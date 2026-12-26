import type { Metadata } from "next";
import { getSettings } from "@/lib/data-source";
import { telHref } from "@/lib/settings-schema";
import { BUSINESS } from "@/lib/site";
import { LegalPage } from "../_components/layout/LegalPage/LegalPage";

export const metadata: Metadata = {
  title: "Accessibilité | Espace Jannat",
  description: "Engagement d'Espace Jannat pour un site utilisable par tous, état de conformité et contact.",
  alternates: { canonical: "/accessibilite" },
};

export default async function AccessibilityPage() {
  const settings = await getSettings();
  return (
    <LegalPage title="Déclaration d'accessibilité" updated="3 décembre 2026">
      <p>{BUSINESS.name} veut que son site soit utilisable par tous, y compris au clavier, avec un lecteur d&apos;écran ou avec un zoom important.</p>

      <h2>État de conformité</h2>
      <p>
        Le site vise le niveau AA des règles WCAG 2.1. Statut : [non conforme / partiellement conforme / conforme], selon un audit réalisé le [date] par
        [personne ou organisme].
      </p>

      <h2>Ce qui est en place</h2>
      <ul>
        <li>Un lien « Aller au contenu » au début de chaque page.</li>
        <li>Navigation complète au clavier, avec un repère de focus visible.</li>
        <li>Textes alternatifs sur les images utiles ; images décoratives ignorées par les lecteurs d&apos;écran.</li>
        <li>Animations désactivées quand le système demande de réduire les mouvements.</li>
      </ul>

      <h2>Limites connues</h2>
      <p>[Liste des points non conformes relevés lors de l&apos;audit, avec la date prévue de correction.]</p>

      <h2>Signaler un problème</h2>
      <p>
        Si un contenu ou une fonction vous est inaccessible, écrivez à <a href={`mailto:${settings.email}`}>{settings.email}</a> ou appelez le{" "}
        <a href={telHref(settings.phone)}>{settings.phone}</a> : nous vous répondrons et vous donnerons l&apos;information sous une autre forme.
      </p>
    </LegalPage>
  );
}
