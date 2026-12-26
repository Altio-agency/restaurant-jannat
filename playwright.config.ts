import { defineConfig, devices } from "@playwright/test";
import { E2E_INTERNAL_TOKEN } from "./tests/e2e/e2e-accounts";

const PORT = 3100;

// End-to-end tests run against a production build: `npm run test:e2e`.
// They use the installed Google Chrome (see docs/decisions.md).
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    // Scroll-reveal never hides content when motion is reduced, so every check sees the final page.
    reducedMotion: "reduce",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: [
    {
      // Admin API with a fresh test database (tests/e2e/api-server.ts). Never reuses a running dev API.
      command: "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/e2e/api-server.ts",
      url: "http://127.0.0.1:4000/health",
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Built here with the admin switched on: the API forwarding is fixed at build time.
      command: `npx next build && npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { DATA_SOURCE: "api", INTERNAL_API_TOKEN: E2E_INTERNAL_TOKEN },
    },
  ],
});
