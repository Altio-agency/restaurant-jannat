import type { Prisma } from "../../generated/prisma/client.ts";
import { db } from "../db.ts";

export const TONES = ["sky", "peach", "olive", "mint", "sage", "blush", "lilac", "straw"] as const;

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

/** A slug not used yet by `exists`, adding -2, -3… if needed. */
export async function uniqueId(base: string, exists: (id: string) => Promise<boolean>) {
  let candidate = base;
  for (let n = 2; await exists(candidate); n += 1) candidate = `${base}-${n}`;
  return candidate;
}

const parseLines = (raw: string): string[] => {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((line): line is string => typeof line === "string") : [];
  } catch {
    return [];
  }
};

const fullMenuQuery = {
  orderBy: { position: "asc" as const },
  include: { sections: { orderBy: { position: "asc" as const }, include: { items: { orderBy: { position: "asc" as const } } } } },
};

/** The whole menu for the admin, hidden categories included, prices in centimes. */
export async function adminMenu() {
  const categories = await db.category.findMany(fullMenuQuery);
  return categories.map((category) => ({
    ...category,
    sections: category.sections.map((section) => ({ ...section, items: section.items.map((item) => ({ ...item, lines: parseLines(item.lines) })) })),
  }));
}

/**
 * The public menu, in the same shape as data/menu.json (prices in dirhams),
 * so the website validates it with the same schema. Hidden categories are left out.
 */
export async function publicMenu() {
  const categories = await db.category.findMany({ ...fullMenuQuery, where: { hidden: false } });
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    tone: category.tone,
    image: category.image,
    sections: category.sections.map((section) => ({
      id: section.id,
      name: section.name,
      items: section.items.map((item) => ({
        id: item.id,
        number: item.number,
        name: item.name,
        price: item.priceCents / 100,
        lines: parseLines(item.lines),
        image: item.image,
        available: item.available,
      })),
    })),
  }));
}

/** Swaps an entity with its neighbour; positions stay 0..n-1. */
export async function move<T extends { id: string; position: number }>(
  siblings: T[],
  id: string,
  direction: "up" | "down",
  save: (id: string, position: number) => Prisma.PrismaPromise<unknown>,
) {
  const ordered = [...siblings].sort((a, b) => a.position - b.position);
  const index = ordered.findIndex((entry) => entry.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= ordered.length) return;
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  await db.$transaction(ordered.map((entry, position) => save(entry.id, position)));
}
