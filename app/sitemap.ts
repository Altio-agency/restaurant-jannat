import type { MetadataRoute } from "next";
import { deriveMenu, readMenu } from "@/lib/menu-store";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const menu = deriveMenu(await readMenu());
  return [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/menu`, changeFrequency: "weekly", priority: 0.9 },
    ...["mentions-legales", "confidentialite", "accessibilite"].map((page) => ({
      url: `${SITE_URL}/${page}`,
      changeFrequency: "yearly" as const,
      priority: 0.2,
    })),
    ...menu.map((category) => ({ url: `${SITE_URL}/menu/${category.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
