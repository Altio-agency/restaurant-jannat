// npm run api:seed -- --owner=email@example.com "Prénom Nom"
// 1. Imports data/menu.seed.json when the menu tables are empty (prices → centimes).
// 2. Creates the first owner when no account exists, with a temporary password
//    written to server/first-login.txt (ignored by git). At first login the owner
//    must change it and turn on two-step; then delete the file.
import { readFileSync, writeFileSync } from "node:fs";
import { db } from "../src/db.ts";
import { hashPassword, temporaryPassword } from "../src/lib/password.ts";
import { parseMenu } from "../../lib/menu-store.ts";

async function seedMenu() {
  if ((await db.category.count()) > 0) return console.log("Menu: already in the database, left as is.");
  const menu = parseMenu(readFileSync("data/menu.seed.json", "utf8"), "data/menu.seed.json");
  for (const [categoryPosition, category] of menu.entries()) {
    await db.category.create({
      data: {
        id: category.id,
        name: category.name,
        tone: category.tone,
        image: category.image,
        position: categoryPosition,
        sections: {
          create: category.sections.map((section, sectionPosition) => ({
            id: section.id,
            name: section.name,
            position: sectionPosition,
            items: {
              create: section.items.map((item, itemPosition) => ({
                id: item.id,
                number: item.number,
                name: item.name,
                priceCents: Math.round(item.price * 100),
                lines: JSON.stringify(item.lines),
                image: item.image,
                available: item.available ?? true,
                position: itemPosition,
              })),
            },
          })),
        },
      },
    });
  }
  console.log(`Menu: imported ${menu.length} categories.`);
}

async function seedOwner() {
  if ((await db.user.count()) > 0) return console.log("Accounts: already exist, no owner created.");
  const ownerArg = process.argv.find((arg) => arg.startsWith("--owner="));
  if (!ownerArg) throw new Error('No account yet. Run: npm run api:seed -- --owner=you@example.com "Your name"');
  const email = ownerArg.slice("--owner=".length).toLowerCase();
  const name = process.argv.find((arg, index) => index > 1 && !arg.startsWith("--")) ?? "Propriétaire";
  const password = temporaryPassword();
  await db.user.create({ data: { email, name, role: "OWNER", passwordHash: await hashPassword(password), mustChangePassword: true } });
  writeFileSync(
    "server/first-login.txt",
    `Espace Jannat admin — first login\n\nEmail: ${email}\nTemporary password: ${password}\n\nAt first login you must choose a new password and turn on two-step.\nThen DELETE this file.\n`,
  );
  console.log(`Accounts: owner ${email} created. Temporary password written to server/first-login.txt (delete it after first login).`);
}

await seedMenu();
await seedOwner();
await db.$disconnect();
