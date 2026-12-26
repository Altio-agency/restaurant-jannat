/**
 * Every shipped image lives in public/images/<set>/<name>-<width>.webp,
 * made by `npm run images` from the originals in assets-src/.
 * Code refers to an image by its base path, e.g. "/images/dishes/tiramisu.webp";
 * lib/image-loader.ts picks the right width for the screen.
 */
export const IMAGE_SETS = {
  /** Wide photos: hero, categories, gallery. Original aspect ratio. */
  photos: [640, 960, 1440, 1920],
  /** Square dish photos. Shown at 78–96 px in lists, 460 px in the detail sheet. */
  dishes: [320, 640, 960],
  /** The round logo. */
  brand: [96, 192, 512],
} as const;

export type ImageSet = keyof typeof IMAGE_SETS;

/** Widths made for photos uploaded in the admin: "d-…" dish squares, "p-…" wide photos. */
export const UPLOAD_WIDTHS = { dish: IMAGE_SETS.dishes, photo: IMAGE_SETS.photos } as const;
const UPLOAD = /^\/uploads\/(d|p)-([0-9a-f-]{36})\.webp$/;

const BASE = /^\/images\/(photos|dishes|brand)\/([a-z0-9-]+)\.webp$/;

/** Splits "/images/dishes/tiramisu.webp" into its set and name; null for any other path or URL. */
export function parseImagePath(src: string): { set: ImageSet; name: string } | null {
  const match = BASE.exec(src);
  return match ? { set: match[1] as ImageSet, name: match[2] } : null;
}

/** The generated file that best fits `width`: the smallest one at least that wide, else the largest. */
export function imageVariant(src: string, width: number) {
  const pick = (widths: readonly number[]) => widths.find((w) => w >= width) ?? widths[widths.length - 1];
  const upload = UPLOAD.exec(src);
  if (upload) return `/uploads/${upload[1]}-${upload[2]}-${pick(UPLOAD_WIDTHS[upload[1] === "d" ? "dish" : "photo"])}.webp`;
  const parsed = parseImagePath(src);
  if (!parsed) return src;
  return `/images/${parsed.set}/${parsed.name}-${pick(IMAGE_SETS[parsed.set])}.webp`;
}
