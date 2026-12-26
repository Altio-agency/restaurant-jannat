import { deriveMenu, readMenu } from "@/lib/menu-store";
import { getSettings } from "@/lib/data-source";
import { BUSINESS, SITE_URL } from "@/lib/site";
import { RevealRoot } from "./_components/layout/RevealRoot/RevealRoot";
import { SiteFooter } from "./_components/layout/SiteFooter/SiteFooter";
import { SiteNav } from "./_components/layout/SiteNav/SiteNav";
import { Gallery } from "./_components/sections/Gallery/Gallery";
import { Hero } from "./_components/sections/Hero/Hero";
import { Journey } from "./_components/sections/Journey/Journey";
import { Reserve } from "./_components/sections/Reserve/Reserve";
import { Ribbons } from "./_components/sections/Ribbons/Ribbons";
import { Story } from "./_components/sections/Story/Story";
import { Universes } from "./_components/sections/Universes/Universes";
import { Visit } from "./_components/sections/Visit/Visit";
import { JsonLd } from "./_components/ui/JsonLd/JsonLd";
import { countItems, findCategory, priceFrom } from "./menu/dishes";

// Built from assets-src/manifest.json by `npm run images`.
const gallery = [
  { src: "/images/photos/dining-room.webp", alt: "Une salle chaleureuse en soirée" },
  { src: "/images/photos/juices.webp", alt: "Jus de fruits frais" },
  { src: "/images/photos/crepes.webp", alt: "Crêpes et pancakes" },
  { src: "/images/photos/breakfast.webp", alt: "Petit déjeuner servi" },
  { src: "/images/photos/pizza.webp", alt: "Pizza sortie du four" },
];

export default async function Home() {
  const [menu, settings] = await Promise.all([readMenu().then(deriveMenu), getSettings()]);
  const za3za3 = findCategory(menu, "za3za3");

  return (
    <RevealRoot className="pageShell">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Restaurant",
          name: BUSINESS.name,
          url: `${SITE_URL}/`,
          image: `${SITE_URL}/images/brand/logo-512.webp`,
          telephone: settings.phone,
          email: settings.email,
          servesCuisine: ["Marocaine", "Jus de fruits", "Crêpes", "Fast food"],
          address: { "@type": "PostalAddress", addressLocality: BUSINESS.city, addressCountry: BUSINESS.country },
          geo: { "@type": "GeoCoordinates", latitude: BUSINESS.latitude, longitude: BUSINESS.longitude },
          openingHoursSpecification: {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            opens: "00:00",
            closes: "23:59",
          },
          hasMenu: `${SITE_URL}/menu`,
          currenciesAccepted: BUSINESS.currency,
        }}
      />
      <SiteNav />
      <Hero
        totalItems={menu.reduce((sum, category) => sum + countItems(category), 0)}
        categoryCount={menu.length}
        cheapest={menu.length ? Math.min(...menu.map(priceFrom)) : 0}
        mainImage={findCategory(menu, "les-jus")?.image ?? menu[0]?.image}
        sideImage={findCategory(menu, "crepes-et-pancakes")?.image ?? menu[1]?.image}
        featured={za3za3 && { name: za3za3.name, slug: za3za3.slug, priceFrom: priceFrom(za3za3) }}
      />
      <Ribbons categories={menu.map((category) => category.name)} />
      <Universes menu={menu} />
      <Journey menu={menu} />
      <Story image={gallery[3]} />
      <Gallery photos={gallery} instagram={settings.instagram || undefined} />
      <Reserve />
      <Visit />
      <SiteFooter />
    </RevealRoot>
  );
}
