import { promises as fs } from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { parseMenu, type StoredCategory } from "../menu-store";
import { updateJson } from "./store";

/** The seed menu, used until the dashboard saves menu.json for the first time. */
const seedMenu = async () => parseMenu(await fs.readFile(path.join(process.cwd(), "data", "menu.seed.json"), "utf8"), "data/menu.seed.json");

/** Applies a change to menu.json (concurrent saves retried, not lost), then refreshes the public pages. */
export async function updateMenu<R>(change: (menu: StoredCategory[]) => R | Promise<R>): Promise<R> {
  const result = await updateJson<StoredCategory[], R>("menu.json", seedMenu, async (raw) => {
    // Normalise once (defaults such as hidden/available) so the stored file always matches the schema.
    const menu = parseMenu(JSON.stringify(raw), "menu.json");
    raw.splice(0, raw.length, ...menu);
    return change(raw);
  });
  refreshSite();
  return result;
}

/** Rebuilds the pre-built public pages so a dashboard change is visible at once. */
export function refreshSite() {
  try {
    revalidatePath("/", "layout");
  } catch {
    // Outside a Next.js request (scripts, tests): nothing to refresh.
  }
}

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replaceAll(/[̀-ͯ]/g, "")
    .replaceAll("&", "et")
    .replaceAll("'", "")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60) || "rubrique";

export function uniqueId(base: string, taken: (id: string) => boolean) {
  let candidate = base;
  for (let n = 2; taken(candidate); n += 1) candidate = `${base}-${n}`;
  return candidate;
}

/** Moves one entry up or down in its list. */
export function move<T extends { id: string }>(list: T[], id: string, direction: "up" | "down") {
  const index = list.findIndex((entry) => entry.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target], list[index]];
}

/** The dashboard's view: positions and prices in centimes (the file keeps dirhams). */
export function adminView(menu: StoredCategory[]) {
  return menu.map((category, position) => ({
    id: category.id,
    name: category.name,
    tone: category.tone,
    image: category.image,
    hidden: category.hidden,
    position,
    sections: category.sections.map((section, sectionPosition) => ({
      id: section.id,
      name: section.name,
      position: sectionPosition,
      items: section.items.map((item, itemPosition) => ({
        id: item.id,
        number: item.number,
        name: item.name,
        priceCents: Math.round(item.price * 100),
        lines: item.lines,
        image: item.image,
        available: item.available,
        position: itemPosition,
      })),
    })),
  }));
}
