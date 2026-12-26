import { getSettings } from "@/lib/data-source";
import { BUSINESS, SITE_URL } from "@/lib/site";
import { SiteFooter } from "../_components/layout/SiteFooter/SiteFooter";
import { SiteNav } from "../_components/layout/SiteNav/SiteNav";
import { MenuBrowser } from "../_components/menu/MenuBrowser/MenuBrowser";
import { MenuHero } from "../_components/menu/MenuHero/MenuHero";
import { JsonLd } from "../_components/ui/JsonLd/JsonLd";
import type { Category } from "./dishes";
import { countItems } from "./dishes";

/** Shared by /menu and /menu/[slug]: same page, different starting category. */
export async function MenuView({ menu, initialSlug }: { menu: Category[]; initialSlug?: string }) {
  const { whatsapp } = await getSettings();
  const total = menu.reduce((sum, category) => sum + countItems(category), 0);

  return (
    <main className="pageShell">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Menu",
          name: `La carte d'${BUSINESS.name}`,
          url: `${SITE_URL}/menu`,
          hasMenuSection: menu.map((category) => ({
            "@type": "MenuSection",
            name: category.name,
            hasMenuItem: category.sections.flatMap((section) =>
              section.items.map((item) => ({
                "@type": "MenuItem",
                name: item.name,
                ...(item.lines.length ? { description: item.lines.join(" ") } : {}),
                offers: { "@type": "Offer", price: item.price, priceCurrency: BUSINESS.currency },
              })),
            ),
          })),
        }}
      />
      <SiteNav tone="dark" />
      <MenuHero total={total} categoryCount={menu.length} />
      <MenuBrowser menu={menu} initialSlug={initialSlug} whatsapp={whatsapp} />
      <SiteFooter />
    </main>
  );
}
