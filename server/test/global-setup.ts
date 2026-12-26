import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

// Fresh database and upload folder for every test run.
export default function setup() {
  rmSync("server/test.db", { force: true });
  rmSync("server/test-uploads", { recursive: true, force: true });
  execSync("npx prisma migrate deploy --config server/prisma.config.ts", {
    env: { ...process.env, DATABASE_URL: "file:./server/test.db" },
    stdio: "ignore",
  });
  return () => {
    rmSync("server/test-uploads", { recursive: true, force: true });
  };
}
