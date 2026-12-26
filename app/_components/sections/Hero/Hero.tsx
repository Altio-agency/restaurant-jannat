import Image from "next/image";
import Link from "next/link";
import { cx } from "@/lib/cx";
import { buttonClass } from "../../ui/Button/button";
import { SpinBadge } from "../../ui/SpinBadge/SpinBadge";
import { Star } from "../../ui/Star/Star";
import ui from "../../ui/ui.module.scss";
import styles from "./Hero.module.scss";

type HeroProps = {
  totalItems: number;
  categoryCount: number;
  cheapest: number;
  mainImage?: string;
  sideImage?: string;
  featured?: { name: string; slug: string; priceFrom: number };
};

export function Hero({ totalItems, categoryCount, cheapest, mainImage, sideImage, featured }: HeroProps) {
  return (
    <section className={styles.hero} id="contenu" tabIndex={-1}>
      <Star className={cx(styles.star, styles.starA)} />
      <Star className={cx(styles.star, styles.starB)} />
      <div className={cx("container", styles.grid)}>
        <div>
          <p className={styles.status}>
            <span className={ui.liveDot} /> Ouvert 24h/24 · 7j/7 à Tanger
          </p>
          <h1 className={styles.title}>
            Le paradis
            <br />
            se <em className={cx(ui.accent, styles.underlined)}>boit</em> frais.
          </h1>
          <p className={styles.lede}>
            Jus pressés, za3za3 généreux, crêpes, petit déjeuner marocain et cuisine de rue — de jour comme de nuit, chez{" "}
            <strong className={styles.ledeStrong}>Espace Jannat</strong>.
          </p>
          <div className={styles.actions}>
            <Link className={buttonClass({ size: "lg", className: styles.action })} href="/menu">
              Explorer la carte <span aria-hidden="true">→</span>
            </Link>
            <Link className={buttonClass({ variant: "ghost", size: "lg", className: styles.action })} href="#reserver">
              Réserver une table
            </Link>
          </div>
          <dl className={styles.stats}>
            <div>
              <dt className={styles.statLabel}>Recettes</dt>
              <dd className={styles.statValue}>{totalItems}</dd>
            </div>
            <div>
              <dt className={styles.statLabel}>Univers</dt>
              <dd className={styles.statValue}>{categoryCount}</dd>
            </div>
            <div>
              <dt className={styles.statLabel}>Dès</dt>
              <dd className={styles.statValue}>
                {cheapest}
                <small className={styles.statUnit}>dh</small>
              </dd>
            </div>
          </dl>
        </div>

        <div className={styles.art}>
          {mainImage && (
            <div className={cx(styles.arch, styles.archMain)}>
              <Image className={styles.archImage} src={mainImage} alt="Jus de fruits frais pressés" fill sizes="(min-width: 1024px) 430px, 72vw" preload />
            </div>
          )}
          {sideImage && (
            <div className={cx(styles.arch, styles.archSide)}>
              <Image className={styles.archImage} src={sideImage} alt="Crêpes maison" fill sizes="(min-width: 1024px) 250px, 42vw" />
            </div>
          )}
          <SpinBadge className={styles.badge} text="OUVERT 24H/24 ✦ TANGER ✦ ESPACE JANNAT ✦ " />
          {featured && (
            <Link className={styles.ticket} href={`/menu/${featured.slug}`}>
              <span className={cx(ui.kicker, ui.kickerSmall, styles.ticketLabel)}>Le chouchou de Tanger</span>
              <strong className={styles.ticketName}>{featured.name}</strong>
              <span className={styles.ticketPrice}>
                dès {featured.priceFrom} dh <span aria-hidden="true">→</span>
              </span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
