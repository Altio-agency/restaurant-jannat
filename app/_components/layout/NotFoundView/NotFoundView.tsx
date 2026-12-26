import Link from "next/link";
import { cx } from "@/lib/cx";
import { buttonClass } from "../../ui/Button/button";
import { Star } from "../../ui/Star/Star";
import ui from "../../ui/ui.module.scss";
import { SiteFooter } from "../SiteFooter/SiteFooter";
import { SiteNav } from "../SiteNav/SiteNav";
import styles from "./NotFoundView.module.scss";

export function NotFoundView() {
  return (
    <main className="pageShell">
      <SiteNav tone="dark" />
      <section className={styles.hero} id="contenu" tabIndex={-1}>
        <Star className={styles.star} />
        <div className={cx("container", styles.inner)}>
          <p className={cx(ui.kicker, ui.kickerLight)}>Erreur 404</p>
          <h1 className={styles.title}>
            Cette page <em className={cx(ui.accent, ui.accentSun)}>n&apos;existe pas.</em>
          </h1>
          <p className={styles.text}>Le lien est peut-être ancien ou mal recopié. La carte, elle, est toujours là — et ouverte 24h/24.</p>
          <div className={styles.actions}>
            <Link className={buttonClass({ size: "lg" })} href="/menu">
              Voir la carte <span aria-hidden="true">→</span>
            </Link>
            <Link className={buttonClass({ variant: "ghostLight", size: "lg" })} href="/">
              Retour à l&apos;accueil
            </Link>
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
