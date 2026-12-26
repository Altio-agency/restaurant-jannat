import AxeBuilder from "@axe-core/playwright";
import { type Browser, type BrowserContext, expect, test } from "@playwright/test";
import { currentStep, totpCode } from "../../server/src/lib/totp.ts";
import { E2E } from "./e2e-accounts.ts";

// The admin is a desktop tool first; one viewport is enough. Tests share one database, so they run in order.
test.describe.configure({ mode: "serial" });
test.skip(({ browserName, isMobile }) => isMobile || browserName !== "chromium", "admin tests run on desktop only");

/** Codes are single use (replay protection), so the owner signs in once through the screen and later tests reuse that session. */
let ownerSession: Awaited<ReturnType<BrowserContext["storageState"]>> | undefined;

async function ownerPage(browser: Browser, baseURL: string | undefined) {
  if (!ownerSession) throw new Error("the sign-in test must run first");
  const context = await browser.newContext({ baseURL, storageState: ownerSession, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  return context.newPage();
}

test("the admin is closed without a session", async ({ page, request }) => {
  await page.goto("/admin/carte");
  await expect(page).toHaveURL(/\/admin\/connexion$/);
  expect((await request.get("/api/admin/menu")).status()).toBe(401);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
});

test("a wrong password shows the generic message", async ({ page }) => {
  await page.goto("/admin/connexion");
  await page.getByLabel("Email").fill(E2E.owner.email);
  await page.getByLabel("Mot de passe").fill("pas-le-bon");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText(/Email, mot de passe ou code incorrect/)).toBeVisible();
});

test("owner signs in with two-step and sees the dashboard", async ({ page, context }) => {
  await page.goto("/admin/connexion");
  await page.getByLabel("Email").fill(E2E.owner.email);
  await page.getByLabel("Mot de passe").fill(E2E.owner.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByLabel("Code à 6 chiffres")).toBeVisible();
  await page.getByLabel("Code à 6 chiffres").fill(totpCode(E2E.owner.totpSecret, currentStep()));
  await page.getByRole("button", { name: "Valider le code" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Bonjour Salma");
  ownerSession = await context.storageState();
  await expect(page.getByText("Plats sur la carte")).toBeVisible();
  await expect(page.getByText("Avant la mise en ligne")).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("a price change and a sold-out dish show on the public menu at once", async ({ browser, baseURL }) => {
  const page = await ownerPage(browser, baseURL);
  await page.goto("/admin/carte");
  await page.getByRole("button", { name: /Desserts/ }).click();
  // The Flan: no public test depends on it (those tests run at the same time on the same data).
  const row = page.locator("li").filter({ has: page.locator('input[value="Flan"]') });
  await row.getByLabel("Prix (dh)").fill("12");
  await row.getByLabel("Disponible").uncheck();
  await row.getByRole("button", { name: "Enregistrer" }).click();
  await expect(row.getByRole("button", { name: "Enregistré ✓" })).toBeVisible();

  await page.goto("/menu/desserts");
  const dish = page.getByRole("button", { name: /Flan/ });
  await expect(dish).toContainText("12");
  await expect(dish).toContainText("Épuisé");
  await dish.click();
  await expect(page.getByText("Épuisé pour le moment")).toBeVisible();
  await expect(page.getByRole("link", { name: "Commander" })).toHaveCount(0);
});

test("settings: an Instagram link appears in the footer", async ({ browser, baseURL }) => {
  const page = await ownerPage(browser, baseURL);
  await page.goto("/admin/reglages");
  await page.getByLabel("Lien Instagram").fill("https://instagram.com/espacejannat");
  await page.getByLabel("Adresse (rue et numéro)").fill("12 rue de la Liberté");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Réglages enregistrés")).toBeVisible();

  await page.goto("/");
  await expect(page.locator("footer").getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://instagram.com/espacejannat");
  await expect(page.getByText("12 rue de la Liberté, Tanger")).toBeVisible();
});

test("the activity log records the changes", async ({ browser, baseURL }) => {
  const page = await ownerPage(browser, baseURL);
  await page.goto("/admin/journal");
  await expect(page.getByText(/Modification — plat : 802 Flan : prix 10 → 12 dh/)).toBeVisible();
});

test("staff must change the temporary password and set up two-step first", async ({ page }) => {
  await page.goto("/admin/connexion");
  await page.getByLabel("Email").fill(E2E.staff.email);
  await page.getByLabel("Mot de passe").fill(E2E.staff.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/admin\/compte$/);
  await expect(page.getByRole("status").first()).toContainText("choisissez votre propre mot de passe");
  await expect(page.getByRole("link", { name: "La carte" })).toHaveCount(0);
  // The menu stays closed through the API too.
  expect((await page.request.get("/api/admin/menu")).status()).toBe(403);
});

// Keep last: it uses up the sign-in limit for this browser's address.
test("sign-in attempts through the website are rate limited", async ({ request }) => {
  const statuses: number[] = [];
  for (let i = 0; i < 25; i += 1) {
    const response = await request.post("/api/auth/login", {
      headers: { Origin: "http://localhost:3100" },
      data: { email: "personne@e2e.test", password: "x" },
    });
    statuses.push(response.status());
  }
  expect(statuses.filter((status) => status >= 500)).toEqual([]);
  expect(statuses).toContain(429);
});
