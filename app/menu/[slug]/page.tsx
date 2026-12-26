import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deriveMenu, readMenu } from "@/lib/menu-store";
import { countItems, findCategory } from "../dishes";
import { MenuView } from "../MenuView";

/** Every category page is built ahead of time; the dashboard rebuilds them after each save (revalidatePath). */
export async function generateStaticParams() {
  return deriveMenu(await readMenu()).map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: PageProps<"/menu/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = findCategory(deriveMenu(await readMenu()), slug);
  if (!category) return {};
  return {
    title: `${category.name} | La carte d'Espace Jannat`,
    description: `${countItems(category)} recettes « ${category.name} » chez Espace Jannat à Tanger, servies 24h/24.`,
    alternates: { canonical: `/menu/${category.slug}` },
  };
}

/** Direct link to a single category — handy for a QR code on the table. Same page as /menu, opened on that category. */
export default async function CategoryPage({ params }: PageProps<"/menu/[slug]">) {
  const { slug } = await params;
  const menu = deriveMenu(await readMenu());
  if (!findCategory(menu, slug)) notFound();
  return <MenuView menu={menu} initialSlug={slug} />;
}
