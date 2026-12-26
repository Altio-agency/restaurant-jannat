import { expect, test } from "@playwright/test";

test.describe("menu", () => {
  test("switching tabs changes the category and the address", async ({ page }) => {
    await page.goto("/menu");
    await expect(page.getByRole("tab", { name: /Les Jus/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: /Desserts/ }).click();
    await expect(page).toHaveURL(/\/menu\/desserts$/);
    await expect(page.getByRole("tabpanel")).toContainText("Tiramisu");
  });

  test("arrow keys move between tabs", async ({ page }) => {
    await page.goto("/menu/les-jus");
    await page.getByRole("tab", { name: /Les Jus/ }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: /Za3za3/ })).toBeFocused();
    await expect(page).toHaveURL(/\/menu\/za3za3$/);
  });

  test("search finds dishes across every category", async ({ page }) => {
    await page.goto("/menu");
    await page.getByPlaceholder(/Une envie/).fill("nutella");
    await expect(page.getByText(/7\s+résultats pour « nutella »/)).toBeVisible();
    await page.getByPlaceholder(/Une envie/).fill("zzzz");
    await expect(page.getByText("Aucun plat ne correspond à « zzzz ».")).toBeVisible();
    await page.getByRole("button", { name: "Voir toute la carte" }).click();
    await expect(page.getByRole("tabpanel")).toBeVisible();
  });

  test("a dish opens a sheet with a WhatsApp order link", async ({ page }) => {
    await page.goto("/menu/desserts");
    await page.getByRole("button", { name: /Tiramisu/ }).click();
    const sheet = page.getByRole("dialog", { name: "Tiramisu" });
    await expect(sheet).toBeVisible();
    const href = await sheet.getByRole("link", { name: "Commander" }).getAttribute("href");
    expect(decodeURIComponent(href ?? "")).toContain("Je voudrais commander : n°810 Tiramisu (18 dh).");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });

  test("every dish shows a photo that loads", async ({ page }) => {
    await page.goto("/menu/fast-food-et-plats");
    const photos = page.locator('[role="tabpanel"] button img');
    await expect(photos).toHaveCount(65);
    const first = photos.first();
    await expect(first).toHaveJSProperty("complete", true);
    expect(await first.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });

  test("an unknown category returns 404", async ({ page }) => {
    const response = await page.goto("/menu/nope");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("n'existe pas");
  });
});
