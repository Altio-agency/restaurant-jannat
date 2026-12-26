import { expect, test } from "@playwright/test";

test.describe("home page", () => {
  test("has one h1, a skip link and working navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("Le paradis");

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await expect(skip).toBeFocused();
    await expect(skip).toHaveAttribute("href", "#contenu");

    await page.getByRole("link", { name: "Explorer la carte" }).click();
    await expect(page).toHaveURL(/\/menu$/);
    await expect(page.locator("h1")).toContainText("La carte");
  });

  test("category cards link to their menu page", async ({ page }) => {
    await page.goto("/");
    await page.locator('#carte a[href="/menu/desserts"]').click();
    await expect(page).toHaveURL(/\/menu\/desserts$/);
    await expect(page.getByRole("tab", { name: /Desserts/ })).toHaveAttribute("aria-selected", "true");
  });

  test("the map loads only after the visitor asks for it", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("iframe")).toHaveCount(0);
    await page.getByRole("button", { name: "Afficher la carte" }).click();
    await expect(page.locator('iframe[title*="Google Maps"]')).toHaveCount(1);
  });

  test("the booking form opens WhatsApp with the details filled in", async ({ page }) => {
    // Capture the URL instead of really opening WhatsApp.
    await page.addInitScript(() => {
      (window as unknown as { opened: string[] }).opened = [];
      window.open = ((url: string) => {
        (window as unknown as { opened: string[] }).opened.push(String(url));
        return null;
      }) as typeof window.open;
    });
    await page.goto("/#reserver");
    await page.getByLabel("Votre nom").fill("Salma");
    await page.getByLabel("Date").fill("2026-12-24");
    await page.getByLabel("Heure").fill("20:30");
    await page.getByRole("button", { name: "Ajouter une personne" }).click();
    await page.getByRole("button", { name: "Envoyer sur WhatsApp" }).click();

    const opened = await page.evaluate(() => (window as unknown as { opened: string[] }).opened);
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatch(/^https:\/\/wa\.me\/212648899502\?text=/);
    const text = decodeURIComponent(opened[0].split("text=")[1]);
    expect(text).toContain("pour 3 personnes");
    expect(text).toContain("24 décembre à 20:30");
    expect(text).toContain("Salma");
    await expect(page.getByText("WhatsApp s'est ouvert avec votre message")).toBeVisible();
  });

  test("the booking form will not send without a name", async ({ page }) => {
    await page.goto("/#reserver");
    await page.getByRole("button", { name: "Envoyer sur WhatsApp" }).click();
    await expect(page.getByLabel("Votre nom")).toHaveJSProperty("validity.valueMissing", true);
  });
});
