import { defineConfig } from "vitest/config";

// API tests: a throwaway SQLite database, created fresh for each run.
export default defineConfig({
  test: {
    include: ["server/test/**/*.test.ts"],
    environment: "node",
    globalSetup: ["server/test/global-setup.ts"],
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "file:./server/test.db",
      SESSION_SECRET: "t3st-0f2b9c7e4a1d8f6b3e5c9a7d2f4b8e1c6a3",
      IP_HASH_SALT: "t3st-9e8d7c6b5a4f3e2d",
      INTERNAL_API_TOKEN: "t3st-int-5a8c1e4f7b2d9a6c3e8f1b4d7a2c5e9f",
      ALLOWED_ORIGINS: "http://localhost:3000",
      TRUST_PROXY_HOPS: "1",
      UPLOAD_DIR: "server/test-uploads",
      TOTP_REQUIRED: "true",
    },
  },
});
