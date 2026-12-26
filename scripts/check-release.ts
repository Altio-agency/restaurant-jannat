// Fails (exit 1) while the site still contains placeholder content that the
// owner must replace before launch. Run before a release: `npm run check:release`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const rules: { pattern: RegExp; reason: string }[] = [
  { pattern: /href="#"/g, reason: 'link with no target (href="#"), e.g. Instagram or Facebook' },
  { pattern: />Tanger, Maroc</g, reason: "address without a street" },
  { pattern: /lorem ipsum|example\.com/gi, reason: "placeholder text" },
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(tsx?|css)$/.test(name) ? [full] : [];
  });
}

const found: string[] = [];
for (const file of sourceFiles(path.join(root, "app"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    for (const rule of rules) {
      if (line.match(rule.pattern)) found.push(`${path.relative(root, file)}:${index + 1}  ${rule.reason}`);
    }
  });
}

// Legal pages are templates: every [placeholder] must be filled in.
for (const page of ["mentions-legales", "confidentialite", "accessibilite"]) {
  const file = path.join(root, "app", page, "page.tsx");
  const count = (readFileSync(file, "utf8").match(/\[[^\]\n]+\]/g) ?? []).length;
  if (count) found.push(`app/${page}/page.tsx  ${count} [placeholder](s) to fill in`);
}

if (!/^https:\/\//.test(process.env.NEXT_PUBLIC_SITE_URL ?? "")) {
  found.push("NEXT_PUBLIC_SITE_URL is not set to the real https:// address (see .env.example)");
}

if (found.length) {
  console.error(`Release check failed — replace these placeholders first:\n${found.join("\n")}`);
  process.exit(1);
}
console.log("Release check passed: no placeholder content found.");
