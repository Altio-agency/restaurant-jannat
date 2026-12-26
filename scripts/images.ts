// Builds every shipped image from its original: `npm run images` (add --force to redo existing files).
// Originals: Unsplash photos are downloaded once into assets-src/originals/ (not committed);
// the logo comes from assets-src/brand/. Output: public/images/<set>/<name>-<width>.webp,
// plus app/icon.png. sharp drops EXIF and other metadata by default.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { IMAGE_SETS, type ImageSet } from "../lib/image-sets.ts";

type Focus = { x: number; y: number; zoom: number };
type Entry = { name: string; unsplash?: string; file?: string; alt?: string; focus?: Focus };
type Manifest = Record<ImageSet, Entry[]>;

const root = process.cwd();
const force = process.argv.includes("--force");
const manifest = JSON.parse(readFileSync(path.join(root, "assets-src/manifest.json"), "utf8")) as Manifest;
const QUALITY = 80;

async function original(entry: Entry): Promise<Buffer> {
  if (entry.file) return readFileSync(path.join(root, entry.file));
  const file = path.join(root, "assets-src/originals", `${entry.unsplash}.jpg`);
  if (!existsSync(file)) {
    // Unsplash serves the original when it is smaller than 2400 px.
    const response = await fetch(`https://images.unsplash.com/photo-${entry.unsplash}?w=2400&q=90&fm=jpg`);
    if (!response.ok) throw new Error(`Download failed for ${entry.name}: HTTP ${response.status}`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return readFileSync(file);
}

/** Square crop around a focus point (fractions of width/height), zoomed in by `zoom`. */
async function squareRegion(input: Buffer, focus?: Focus) {
  const { width = 0, height = 0 } = await sharp(input).rotate().metadata();
  const side = Math.round(Math.min(width, height) / (focus?.zoom ?? 1));
  const cx = (focus?.x ?? 0.5) * width;
  const cy = (focus?.y ?? 0.5) * height;
  const left = Math.round(Math.min(Math.max(cx - side / 2, 0), width - side));
  const top = Math.round(Math.min(Math.max(cy - side / 2, 0), height - side));
  return { left, top, width: side, height: side };
}

async function build(set: ImageSet, entry: Entry) {
  const outDir = path.join(root, "public/images", set);
  mkdirSync(outDir, { recursive: true });
  const widths = IMAGE_SETS[set];
  const targets = widths.map((width) => ({ width, file: path.join(outDir, `${entry.name}-${width}.webp`) }));
  if (!force && targets.every((target) => existsSync(target.file))) return 0;

  const input = await original(entry);
  const square = set !== "photos";
  const region = square ? await squareRegion(input, entry.focus) : null;
  for (const { width, file } of targets) {
    let image = sharp(input).rotate();
    if (region) image = image.extract(region).resize(width, width);
    else image = image.resize({ width, withoutEnlargement: true });
    await image.webp({ quality: QUALITY }).toFile(file);
  }
  return targets.length;
}

let written = 0;
for (const set of Object.keys(IMAGE_SETS) as ImageSet[]) {
  for (const entry of manifest[set] ?? []) written += await build(set, entry);
}

// Browser tab icon (Next.js app/icon.png convention): 512 px is plenty.
const icon = path.join(root, "app/icon.png");
const logo = manifest.brand.find((entry) => entry.name === "logo");
if (logo && (force || (existsSync(icon) && readFileSync(icon).length > 200_000))) {
  await sharp(await original(logo))
    .resize(512, 512)
    .png({ compressionLevel: 9, palette: true })
    .toFile(icon);
  written += 1;
}

// Share image (Next.js app/opengraph-image.png convention): 1200×630 PNG, the one
// format exception the playbook allows, since social apps don't all read WebP.
const ogImage = path.join(root, "app/opengraph-image.png");
const ogPhoto = manifest.photos.find((entry) => entry.name === "juices");
if (logo && ogPhoto && (force || !existsSync(ogImage))) {
  const [width, height] = [1200, 630];
  const overlay = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#2d0b20" stop-opacity="0.95"/><stop offset="0.6" stop-color="#2d0b20" stop-opacity="0.55"/><stop offset="1" stop-color="#2d0b20" stop-opacity="0.1"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <text x="80" y="300" font-family="Georgia, serif" font-size="96" fill="#fff6ec">Espace <tspan font-style="italic" fill="#ffc94a">Jannat</tspan></text>
      <text x="84" y="380" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700" fill="#fff6ec">Jus, za3za3, crêpes &amp; cuisine de rue</text>
      <text x="84" y="440" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#ffd9e8">Tanger · ouvert 24h/24</text>
    </svg>`,
  );
  const badge = await sharp(await original(logo))
    .resize(220, 220)
    .png()
    .toBuffer();
  await sharp(await original(ogPhoto))
    .resize(width, height, { fit: "cover" })
    .composite([
      { input: overlay, top: 0, left: 0 },
      { input: badge, top: 60, left: width - 300 },
    ])
    .png({ compressionLevel: 9, palette: true })
    .toFile(ogImage);
  writeFileSync(path.join(root, "app/opengraph-image.alt.txt"), "Espace Jannat, Tanger : jus, za3za3, crêpes et cuisine de rue, ouvert 24h/24\n");
  written += 1;
}

console.log(`Images: ${written} file(s) written.`);
