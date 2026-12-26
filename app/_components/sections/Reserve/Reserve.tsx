import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { getSettings } from "@/lib/data-source";
import { telHref } from "@/lib/settings-schema";
import { ReserveForm } from "../ReserveForm/ReserveForm";
import { Star } from "../../ui/Star/Star";
import { WhatsAppIcon } from "../../ui/WhatsAppIcon/WhatsAppIcon";
import ui from "../../ui/ui.module.scss";
import styles from "./Reserve.module.scss";

export async function Reserve() {
  const settings = await getSettings();
  return (
    <section className={cx("section", styles.reserve)} id="reserver">
      <Star className={styles.star} />
      <div className={cx("container", styles.grid)}>
        <div data-reveal>
          <p className={cx(ui.kicker, ui.kickerLight)}>Réservations</p>
          <h2 className={ui.title}>
            Votre table
            <br />
            vous <em className={cx(ui.accent, ui.accentSun)}>attend.</em>
          </h2>
          <p className={styles.text}>
            Envoyez votre demande de réservation sur WhatsApp en remplissant le formulaire. Pour un grand groupe ou un événement, appelez-nous.
          </p>
          <div className={styles.contacts}>
            <a className={styles.contact} href={telHref(settings.phone)}>
              <small className={styles.contactLabel}>Appeler</small>
              {settings.phone}
            </a>
            <a className={styles.contact} href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noreferrer">
              <small className={styles.contactLabel}>WhatsApp</small>
              <span className={styles.contactValue}>
                <WhatsAppIcon size={18} /> Discuter maintenant
              </span>
            </a>
          </div>
        </div>
        <div data-reveal style={{ "--reveal-delay": "140ms" } as CSSProperties}>
          <ReserveForm whatsapp={settings.whatsapp} />
        </div>
      </div>
    </section>
  );
}
