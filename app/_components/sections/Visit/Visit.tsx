import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { getSettings } from "@/lib/data-source";
import { telHref } from "@/lib/settings-schema";
import { BUSINESS } from "@/lib/site";
import { MapEmbed } from "../../ui/MapEmbed/MapEmbed";
import ui from "../../ui/ui.module.scss";
import styles from "./Visit.module.scss";

const MAPS_URL =
  "https://www.google.com/maps/place/Espace+Jannat/@35.7685954,-5.7645648,17.25z/data=!4m6!3m5!1s0xd0b81000d1e7fb9:0xf56c2e9a23a70dc2!8m2!3d35.7691554!4d-5.7628984!16s%2Fg%2F11zcsbm4tw";

export async function Visit() {
  const settings = await getSettings();
  return (
    <section className={cx("section", styles.visit)} id="infos">
      <div className={cx("container", styles.grid)}>
        <div data-reveal>
          <p className={ui.kicker}>Nous trouver</p>
          <h2 className={ui.title}>
            Venez affamés,
            <br />
            <em className={ui.accent}>repartez heureux.</em>
          </h2>
          <div className={styles.cards}>
            <div className={styles.card}>
              <span className={cx(ui.kicker, ui.kickerSmall)}>Horaires</span>
              <strong className={styles.value}>{settings.hoursNote}</strong>
            </div>
            <div className={styles.card}>
              <span className={cx(ui.kicker, ui.kickerSmall)}>Adresse</span>
              <strong className={styles.value}>{settings.addressStreet ? `${settings.addressStreet}, ${settings.city}` : `${settings.city}, Maroc`}</strong>
              <a className={cx(ui.linkArrow, styles.cardLink)} href={MAPS_URL} target="_blank" rel="noreferrer">
                Itinéraire <span aria-hidden="true">↗</span>
              </a>
            </div>
            <div className={styles.card}>
              <span className={cx(ui.kicker, ui.kickerSmall)}>Contact</span>
              <strong className={styles.value}>
                <a href={telHref(settings.phone)}>{settings.phone}</a>
              </strong>
              <a className={styles.note} href={`mailto:${settings.email}`}>
                {settings.email}
              </a>
            </div>
          </div>
        </div>
        <div className={styles.map} data-reveal style={{ "--reveal-delay": "140ms" } as CSSProperties}>
          <MapEmbed
            embedUrl={`https://www.google.com/maps?q=${BUSINESS.latitude},${BUSINESS.longitude}&z=16&output=embed`}
            directionsUrl={MAPS_URL}
            title="Localisation d'Espace Jannat sur Google Maps"
          />
        </div>
      </div>
    </section>
  );
}
