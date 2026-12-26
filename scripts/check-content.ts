// Fails (exit 1) when a menu file is invalid or points at a photo that does not exist.
// Runs before every build: `npm run check:content`.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { IMAGE_SETS, parseImagePath } from "../lib/image-sets.ts";
import { parseMenu } from "../lib/menu-store.ts";

const root = process.cwd();
const files = ["data/menu.seed.json", "data/menu.json"].filter((file) => existsSync(path.join(root, file)));
const problems: string[] = [];

for (const file of files) {
  try {
    const menu = parseMenu(readFileSync(path.join(root, file), "utf8"), file);
    for (const category of menu) {
      const images = [category.image, ...category.sections.flatMap((section) => section.items.map((item) => item.image))];
      for (const image of images) {
        if (!image?.startsWith("/")) continue;
        // "/images/<set>/<name>.webp" stands for its generated widths (see lib/image-sets.ts).
        const parsed = parseImagePath(image);
        const files = parsed ? IMAGE_SETS[parsed.set].map((width) => `images/${parsed.set}/${parsed.name}-${width}.webp`) : [image.slice(1)];
        for (const file of files) {
          if (!existsSync(path.join(root, "public", file))) problems.push(`${file}: missing photo public/${file} (run npm run images)`);
        }
      }
    }
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error));
  }
}

if (problems.length) {
  console.error(`Content check failed:\n${[...new Set(problems)].join("\n")}`);
  process.exit(1);
}
console.log(`Content check passed (${files.join(", ")}).`);
