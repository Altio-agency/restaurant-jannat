// Starts the admin API for the browser tests with a fresh throwaway database:
// migrations, the seed menu and two known test accounts. Never used outside tests.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

import { E2E, E2E_INTERNAL_TOKEN } from "./e2e-accounts.ts";

Object.assign(process.env, {
  NODE_ENV: "test",
  API_PORT: "4000",
  DATABASE_URL: "file:./server/e2e.db",
  SESSION_SECRET: "e2e-4b9f2c7d1e8a3f6b0c5d9e2a7f4b1c8d6e3a",
  IP_HASH_SALT: "e2e-7c3a9f1d5b8e2c4a",
  INTERNAL_API_TOKEN: E2E_INTERNAL_TOKEN,
  ALLOWED_ORIGINS: "http://localhost:3100",
  TRUST_PROXY_HOPS: "1",
  UPLOAD_DIR: "server/e2e-uploads",
  TOTP_REQUIRED: "true",
});

rmSync("server/e2e.db", { force: true });
rmSync("server/e2e-uploads", { recursive: true, force: true });
execSync("npx prisma migrate deploy --config server/prisma.config.ts", { stdio: "ignore", env: process.env });

const { db } = await import("../../server/src/db.ts");
const { hashPassword } = await import("../../server/src/lib/password.ts");
// Accounts first: the seed then only imports the menu (it creates no owner and writes no file).
await db.user.create({
  data: {
    email: E2E.owner.email,
    name: "Salma Proprio",
    role: "OWNER",
    passwordHash: await hashPassword(E2E.owner.password),
    totpSecret: E2E.owner.totpSecret,
    totpEnabled: true,
    mustChangePassword: false,
  },
});
await db.user.create({
  data: { email: E2E.staff.email, name: "Omar Équipe", role: "STAFF", passwordHash: await hashPassword(E2E.staff.password), mustChangePassword: true },
});
execSync("node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON server/prisma/seed.ts", { stdio: "ignore", env: process.env });

await import("../../server/src/server.ts");
