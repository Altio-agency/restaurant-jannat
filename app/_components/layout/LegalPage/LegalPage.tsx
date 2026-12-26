import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import ui from "../../ui/ui.module.scss";
import { SiteFooter } from "../SiteFooter/SiteFooter";
import { SiteNav } from "../SiteNav/SiteNav";
import styles from "./LegalPage.module.scss";

/**
 * Shared frame for the legal pages. The text is a template with [placeholders]
 * that the owner completes and has checked; the notice says so on the page.
 */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="pageShell">
      <SiteNav tone="dark" />
      <header className={styles.hero} id="contenu" tabIndex={-1}>
        <div className="container">
          <p className={cx(ui.kicker, ui.kickerLight)}>Espace Jannat · Informations</p>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.updated}>Dernière mise à jour : {updated}</p>
        </div>
      </header>
      <div className={cx("container", styles.body)}>
        <p className={styles.notice} role="note">
          Modèle à compléter : les passages entre [crochets] doivent être remplis par l&apos;établissement. Ce texte n&apos;est pas un conseil juridique et doit
          être relu par un professionnel avant la mise en ligne.
        </p>
        <div className={styles.prose}>{children}</div>
      </div>
      <SiteFooter />
    </main>
  );
}
