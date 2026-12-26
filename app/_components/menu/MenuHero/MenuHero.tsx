import { cx } from "@/lib/cx";
import { Star } from "../../ui/Star/Star";
import ui from "../../ui/ui.module.scss";
import styles from "./MenuHero.module.scss";

export function MenuHero({ total, categoryCount }: { total: number; categoryCount: number }) {
  return (
    <header className={styles.hero} id="contenu" tabIndex={-1}>
      <Star className={styles.star} />
      <div className="container">
        <p className={cx(ui.kicker, ui.kickerLight)}>Espace Jannat · Tanger</p>
        <h1 className={styles.title}>
          La <em className={cx(ui.accent, ui.accentSun)}>carte.</em>
        </h1>
        <p className={styles.meta}>
          <span className={styles.chip}>{total} recettes</span>
          <span className={styles.chip}>{categoryCount} univers</span>
          <span className={styles.chip}>
            <i className={ui.liveDot} /> Servies 24h/24
          </span>
        </p>
      </div>
    </header>
  );
}
