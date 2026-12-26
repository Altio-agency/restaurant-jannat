import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = ["/", "/menu", "/menu/desserts", "/mentions-legales", "/confidentialite", "/accessibilite", "/nope"];

test.describe("accessibility (axe)", () => {
  for (const path of pages) {
    test(`${path} has no serious or critical issues`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
      expect(blocking.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});

test.describe("responsive", () => {
  for (const width of [320, 375, 430]) {
    test(`no sideways scroll at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/", "/menu", "/confidentialite"]) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test("form fields use at least 16px text (no zoom on iPhone)", async ({ page }) => {
    await page.goto("/");
    const sizes = await page.locator("form input, form textarea").evaluateAll((fields) => fields.map((field) => parseFloat(getComputedStyle(field).fontSize)));
    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16);
  });
});

test.describe("SEO", () => {
  for (const path of ["/", "/menu", "/menu/desserts", "/confidentialite"]) {
    test(`${path} has title, description, canonical and one h1`, async ({ page }) => {
      await page.goto(path);
      const title = await page.title();
      expect(title.length).toBeGreaterThan(0);
      expect(title.length).toBeLessThanOrEqual(60);
      const description = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
      expect(description.length).toBeGreaterThan(0);
      expect(description.length).toBeLessThanOrEqual(155);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator("h1")).toHaveCount(1);
    });
  }

  test("structured data describes the restaurant and the menu", async ({ page }) => {
    await page.goto("/");
    const home = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}");
    expect(home["@type"]).toBe("Restaurant");
    await page.goto("/menu");
    const menu = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}");
    expect(menu["@type"]).toBe("Menu");
    expect(menu.hasMenuSection.length).toBe(8);
  });

  test("robots, sitemap and share image are served", async ({ request }) => {
    expect((await request.get("/robots.txt")).status()).toBe(200);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/menu/desserts");
    expect(sitemap).toContain("/confidentialite");
    expect((await request.get("/opengraph-image.png")).headers()["content-type"]).toBe("image/png");
  });
});

test.describe("security headers", () => {
  test("pages send the baseline headers and hide the framework", async ({ request }) => {
    const headers = (await request.get("/")).headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["strict-transport-security"]).toContain("max-age=31536000");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
});
