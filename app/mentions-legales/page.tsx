import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/data-source";
import { telHref } from "@/lib/settings-schema";
import { BUSINESS } from "@/lib/site";
import { LegalPage } from "../_components/layout/LegalPage/LegalPage";

export const metadata: Metadata = {
  title: "Mentions légales | Espace Jannat",
  description: "Éditeur, hébergeur et propriété intellectuelle du site d'Espace Jannat à Tanger.",
  alternates: { canonical: "/mentions-legales" },
};

export default async function LegalNoticePage() {
  const settings = await getSettings();
  return (
    <LegalPage title="Mentions légales" updated="3 décembre 2026">
      <h2>Éditeur du site</h2>
      <ul>
        <li>Nom commercial : {BUSINESS.name}</li>
        <li>Raison sociale et forme juridique : [raison sociale], [forme juridique]</li>
        <li>Adresse : [adresse complète], Tanger, Maroc</li>
        <li>Registre du commerce : [ville] n° [numéro RC]</li>
        <li>Identifiant commun de l&apos;entreprise (ICE) : [numéro ICE]</li>
        <li>Identifiant fiscal (IF) : [numéro IF]</li>
        <li>
          Téléphone : <a href={telHref(settings.phone)}>{settings.phone}</a> · E-mail : <a href={`mailto:${settings.email}`}>{settings.email}</a>
        </li>
        <li>Directeur de la publication : [nom et prénom]</li>
      </ul>

      <h2>Hébergement</h2>
      <p>Le site est hébergé par [nom de l&apos;hébergeur], [adresse de l&apos;hébergeur], [site web ou téléphone de l&apos;hébergeur].</p>

      <h2>Propriété intellectuelle</h2>
      <p>Le nom, le logo, les textes et la mise en page du site appartiennent à {BUSINESS.name}. Toute reproduction sans autorisation écrite est interdite.</p>
      <p>
        Les photographies des plats sont des photos d&apos;illustration issues d&apos;Unsplash, utilisées sous la licence Unsplash ; elles ne représentent pas
        exactement les plats servis.
      </p>

      <h2>Prix</h2>
      <p>Les prix affichés sont en dirhams marocains (MAD), service compris. Ils peuvent changer ; le prix applicable est celui affiché sur place.</p>

      <h2>Données personnelles</h2>
      <p>
        Voir la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>
    </LegalPage>
  );
}
