import type { Metadata } from "next";
import { getSettings } from "@/lib/data-source";
import { BUSINESS } from "@/lib/site";
import { LegalPage } from "../_components/layout/LegalPage/LegalPage";

export const metadata: Metadata = {
  title: "Confidentialité | Espace Jannat",
  description: "Quelles données le site d'Espace Jannat traite, pourquoi, et comment exercer vos droits (loi 09-08).",
  alternates: { canonical: "/confidentialite" },
};

export default async function PrivacyPage() {
  const settings = await getSettings();
  return (
    <LegalPage title="Politique de confidentialité" updated="3 décembre 2026">
      <p>
        Cette page explique quelles données personnelles sont traitées quand vous utilisez ce site, conformément à la loi n° 09-08 relative à la protection des
        personnes physiques à l&apos;égard du traitement des données à caractère personnel.
      </p>

      <h2>Responsable du traitement</h2>
      <p>
        {BUSINESS.name}, [raison sociale], [adresse complète], Tanger. Contact : <a href={`mailto:${settings.email}`}>{settings.email}</a>.
      </p>

      <h2>Ce que le site ne fait pas</h2>
      <ul>
        <li>Le site ne crée pas de compte et n&apos;enregistre aucune donnée dans une base de données.</li>
        <li>Le site ne dépose aucun cookie et n&apos;utilise aucun outil de mesure d&apos;audience ou de publicité.</li>
      </ul>

      <h2>Réservations et commandes par WhatsApp</h2>
      <p>
        Le formulaire de réservation et le bouton « Commander » préparent un message dans WhatsApp. Rien n&apos;est envoyé tant que vous n&apos;appuyez pas
        vous-même sur « Envoyer » dans WhatsApp. Le message (nom, date, heure, nombre de personnes, précision éventuelle) est alors transmis par WhatsApp,
        service de Meta Platforms, et reçu par l&apos;établissement pour traiter votre demande. Il est conservé [durée de conservation] dans la messagerie de
        l&apos;établissement.
      </p>

      <h2>Carte Google Maps</h2>
      <p>
        La carte de la section « Nous trouver » n&apos;est chargée que si vous cliquez sur « Afficher la carte ». Google peut alors déposer des cookies et
        recevoir votre adresse IP, selon sa propre politique de confidentialité.
      </p>

      <h2>Journaux techniques</h2>
      <p>
        Comme tout site, l&apos;hébergeur enregistre des journaux techniques (adresse IP, page demandée, date) pour la sécurité du service. Ils sont conservés
        [durée] puis supprimés.
      </p>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez demander l&apos;accès, la rectification ou la suppression de vos données, et vous opposer à leur traitement, en écrivant à{" "}
        <a href={`mailto:${settings.email}`}>{settings.email}</a>. Vous pouvez aussi saisir la Commission nationale de contrôle de la protection des données à
        caractère personnel (CNDP).
      </p>
      <p>Déclaration auprès de la CNDP : [numéro de récépissé, ou « non requise » après vérification].</p>
    </LegalPage>
  );
}
