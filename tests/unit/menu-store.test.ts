import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deriveMenu, parseMenu } from "@/lib/menu-store";

const validItem = { id: "1", number: "100", name: "Jus d'orange", price: 15, lines: ["+5dh à emporter"], image: "/images/dishes/orange.webp" };
const validMenu = [{ id: "les-jus", name: "Les Jus", tone: "sky", image: null, sections: [{ id: "classiques", name: "Classiques", items: [validItem] }] }];

describe("parseMenu", () => {
  it("accepts the committed seed menu", () => {
    const menu = parseMenu(readFileSync("data/menu.seed.json", "utf8"), "seed");
    expect(menu.length).toBeGreaterThan(0);
    expect(menu.flatMap((category) => category.sections.flatMap((section) => section.items)).length).toBe(268);
  });

  it("accepts a valid menu and drops unknown fields", () => {
    const menu = parseMenu(JSON.stringify([{ ...validMenu[0], extra: "ignored" }]), "test");
    expect(menu[0]).not.toHaveProperty("extra");
  });

  it.each([
    ["negative price", { ...validItem, price: -5 }, "price"],
    ["outside image URL", { ...validItem, image: "https://evil.example/x.png" }, "image"],
    ["script image URL", { ...validItem, image: "javascript:alert(1)" }, "image"],
    ["protocol-relative image", { ...validItem, image: "//evil/x.png" }, "image"],
    ["empty name", { ...validItem, name: "" }, "name"],
  ])("refuses a %s", (_label, item, field) => {
    const bad = [{ ...validMenu[0], sections: [{ ...validMenu[0].sections[0], items: [item] }] }];
    expect(() => parseMenu(JSON.stringify(bad), "test.json")).toThrow(new RegExp(`test.json is not a valid menu[\\s\\S]*${field}`));
  });

  it("refuses an unknown tone", () => {
    expect(() => parseMenu(JSON.stringify([{ ...validMenu[0], tone: "pink" }]), "t")).toThrow(/tone/);
  });

  it("refuses text that is not JSON", () => {
    expect(() => parseMenu("{ not json", "t")).toThrow();
  });
});

describe("deriveMenu", () => {
  it("uses ids as slugs and turns null into undefined", () => {
    const [category] = deriveMenu(parseMenu(JSON.stringify(validMenu), "t"));
    expect(category.slug).toBe("les-jus");
    expect(category.image).toBeUndefined();
    expect(category.sections[0].slug).toBe("classiques");
    expect(category.sections[0].items[0]).toEqual({
      number: "100",
      name: "Jus d'orange",
      price: 15,
      lines: ["+5dh à emporter"],
      image: "/images/dishes/orange.webp",
      available: true, // missing in the file → available
    });
  });
});

describe("readMenuFile (read-only hosts such as Vercel)", () => {
  it("uses the committed seed when there is no local menu.json, without writing anything", async () => {
    const { mkdtempSync, copyFileSync, readdirSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { readMenuFile } = await import("@/lib/menu-store");
    const dir = mkdtempSync(path.join(tmpdir(), "jannat-"));
    copyFileSync("data/menu.seed.json", path.join(dir, "menu.seed.json"));
    const menu = await readMenuFile(dir);
    expect(menu.length).toBe(8);
    expect(readdirSync(dir)).toEqual(["menu.seed.json"]); // no menu.json created
  });
});
