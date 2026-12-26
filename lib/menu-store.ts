import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { readText } from "./admin/store.ts";

/**
 * Where the menu comes from: menu.json in the dashboard's store (data/ on a
 * computer, private Vercel Blob online, see lib/admin/store.ts), or the
 * committed data/menu.seed.json until the menu is saved for the first time.
 */

const DATA_DIR = path.join(process.cwd(), "data");

// The shape menu.json must have. Checked on every read, so a typo in the file
// gives one clear error instead of a broken page. Unknown fields are dropped.

/**
 * A file on this site ("/images/dishes/x.webp"). Outside URLs are refused: the
 * security policy (next.config.ts) only allows images from the site itself.
 */
const imageSchema = z
  .string()
  .regex(/^\/(?!\/)/, "image must be a path on this site, starting with /")
  .nullable();

const itemSchema = z.object({
  id: z.string().min(1),
  number: z.string().min(1),
  name: z.string().min(1),
  price: z.number().finite().nonnegative(),
  lines: z.array(z.string()),
  image: imageSchema,
  /** False when the dish is sold out (set in the admin). */
  available: z.boolean().default(true),
});

const sectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).nullable(),
  items: z.array(itemSchema),
});

// Each tone has matching colours in app/globals.css.
const toneSchema = z.enum(["sky", "peach", "olive", "mint", "sage", "blush", "lilac", "straw"]);

const categorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tone: toneSchema,
  image: imageSchema,
  /** Hidden from the public site (set in the dashboard). */
  hidden: z.boolean().default(false),
  sections: z.array(sectionSchema),
});

export const menuSchema = z.array(categorySchema);

export type StoredItem = z.infer<typeof itemSchema>;
export type StoredSection = z.infer<typeof sectionSchema>;
export type StoredCategory = z.infer<typeof categorySchema>;

/** Parses menu JSON text; throws an error that names the bad field (e.g. "[0].sections[2].items[5].price"). */
export function parseMenu(text: string, source: string): StoredCategory[] {
  const result = menuSchema.safeParse(JSON.parse(text));
  if (!result.success) throw new Error(`${source} is not a valid menu:\n${z.prettifyError(result.error)}`);
  return result.data;
}

/**
 * Reads the menu from files, never writing anything (Vercel and similar hosts
 * have a read-only disk): data/menu.json when it exists (a local edited copy,
 * not committed), otherwise data/menu.seed.json (committed, always deployed).
 */
export async function readMenuFile(dir = DATA_DIR): Promise<StoredCategory[]> {
  try {
    return parseMenu(await fs.readFile(path.join(dir, "menu.json"), "utf8"), "data/menu.json");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return parseMenu(await fs.readFile(path.join(dir, "menu.seed.json"), "utf8"), "data/menu.seed.json");
  }
}

/** The menu edited in the dashboard (menu.json in the store), or the committed seed until the first save. */
export async function readMenu(): Promise<StoredCategory[]> {
  const stored = await readText("menu.json");
  if (stored) return parseMenu(stored.text, "menu.json");
  return parseMenu(await fs.readFile(path.join(DATA_DIR, "menu.seed.json"), "utf8"), "data/menu.seed.json");
}

// ---------------------------------------------------------------------------
// Public-facing shape: what the menu pages render. Each entity's stable `id`
// doubles as its URL `slug`.

export type PublicItem = { number: string; name: string; price: number; lines: string[]; image?: string; available: boolean };
export type PublicSection = { name?: string; slug: string; items: PublicItem[] };
export type PublicCategory = { name: string; tone: string; image?: string; slug: string; sections: PublicSection[] };

export function deriveMenu(stored: StoredCategory[]): PublicCategory[] {
  return stored
    .filter((category) => !category.hidden)
    .map((category) => ({
      name: category.name,
      tone: category.tone,
      image: category.image ?? undefined,
      slug: category.id,
      sections: category.sections.map((section) => ({
        name: section.name ?? undefined,
        slug: section.id,
        items: section.items.map((item) => ({
          number: item.number,
          name: item.name,
          price: item.price,
          lines: item.lines,
          image: item.image ?? undefined,
          available: item.available,
        })),
      })),
    }));
}
