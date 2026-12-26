import { describe, expect, it } from "vitest";
import type { Category } from "@/app/menu/dishes";
import { countItems, findCategory, matches, priceFrom, slugify } from "@/app/menu/dishes";

const category: Category = {
  name: "Crêpes",
  tone: "mint",
  slug: "crepes",
  sections: [
    { slug: "sucrees", items: [{ number: "407", name: "Crêpe Nutella", price: 30, lines: [], available: true }] },
    { slug: "salees", items: [{ number: "410", name: "Crêpe fromage", price: 25.5, lines: ["Emmental fondu"], available: true }] },
  ],
};

describe("slugify", () => {
  it("removes accents and symbols", () => {
    expect(slugify("Crêpes & Pancakes")).toBe("crepes-et-pancakes");
    expect(slugify("  Jus d'orange ! ")).toBe("jus-dorange");
  });
});

describe("matches (menu search)", () => {
  const item = category.sections[1].items[0];
  it.each(["fromage", "FROMAGE", "crepe", "410", "emmental fondu"])("finds %s", (query) => expect(matches(item, query)).toBe(true));
  it("does not match other words", () => expect(matches(item, "nutella")).toBe(false));
});

describe("category helpers", () => {
  it("counts items across sections", () => expect(countItems(category)).toBe(2));
  it("finds the cheapest price", () => expect(priceFrom(category)).toBe(25.5));
  it("returns 0 for an empty category", () => expect(priceFrom({ ...category, sections: [] })).toBe(0));
  it("finds a category by slug", () => {
    expect(findCategory([category], "crepes")).toBe(category);
    expect(findCategory([category], "nope")).toBeUndefined();
  });
});
