import path from "node:path";
import { defineConfig } from "prisma/config";

// Loads server/.env when present (Node's built-in loader; no dotenv package needed).
try {
  process.loadEnvFile("server/.env");
} catch {
  // No file: the variables come from the real environment (production, CI).
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Relative SQLite paths are resolved from the project folder, like the API does (server/src/db.ts).
  datasource: { url: `file:${path.resolve(process.cwd(), (process.env.DATABASE_URL ?? "file:./server/dev.db").replace(/^file:/, ""))}` },
});
