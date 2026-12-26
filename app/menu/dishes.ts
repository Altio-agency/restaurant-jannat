/**
 * Public-facing menu types and pure helpers, shared by the menu pages. The
 * actual data lives in data/menu.json, read through lib/menu-store.ts
 * (readMenu + deriveMenu) — this file no longer holds any menu content
 * itself, just the shape and small helpers.
 *
 * Shape: category -> section (sub-category, optional) -> item.
 * A category whose only section has no `name` renders its items directly,
 * with no sub-category list in between (e.g. Za3za3, Desserts).
 */

import type { PublicCategory, PublicItem, PublicSection } from "@/lib/menu-store";

export type MenuItem = PublicItem;
export type Section = PublicSection;
export type MenuSection = PublicSection;
export type Category = PublicCategory;

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replaceAll(/[̀-ͯ]/g, "")
    .replaceAll("&", "et")
    .replaceAll("'", "")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const findCategory = (menu: Category[], slug: string) => menu.find((category) => category.slug === slug);

export const countItems = (category: Category) => category.sections.reduce((total, section) => total + section.items.length, 0);

/** Cheapest item in a category, for "dès 15 dh" labels. */
export const priceFrom = (category: Category) => {
  const prices = category.sections.flatMap((section) => section.items.map((item) => item.price));
  return prices.length ? Math.min(...prices) : 0;
};

/** Case/accent-insensitive haystack used by the menu search. */
export const matches = (item: MenuItem, query: string) => slugify(`${item.number} ${item.name} ${item.lines.join(" ")}`).includes(slugify(query));
