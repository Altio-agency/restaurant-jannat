import type { Metadata } from "next";
import { deriveMenu, readMenu } from "@/lib/menu-store";
import { MenuView } from "./MenuView";

export const metadata: Metadata = {
  title: "La carte | Espace Jannat",
  description: "Jus, za3za3, crêpes, petit déjeuner, fast food et desserts : toute la carte d'Espace Jannat à Tanger, servie 24h/24.",
  alternates: { canonical: "/menu" },
};

export default async function MenuPage() {
  const menu = deriveMenu(await readMenu());
  return <MenuView menu={menu} />;
}
