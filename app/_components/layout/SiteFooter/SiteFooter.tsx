import Image from "next/image";
import Link from "next/link";
import { cx } from "@/lib/cx";
import { getSettings } from "@/lib/data-source";
import { telHref } from "@/lib/settings-schema";
import { WhatsAppIcon } from "../../ui/WhatsAppIcon/WhatsAppIcon";
import { buttonClass } from "../../ui/Button/button";
import { Star } from "../../ui/Star/Star";
import { WhatsAppButton } from "../WhatsAppButton/WhatsAppButton";
import ui from "../../ui/ui.module.scss";
import styles from "./SiteFooter.module.scss";

const link = cx(styles.item, styles.itemLink);

export async function SiteFooter() {
  const settings = await getSettings();
  const whatsapp = `https://wa.me/${settings.whatsapp}`;
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.cta}>
          <p className={cx(ui.kicker, ui.kickerLight, ui.kickerCentered)}>Une envie, à toute heure ?</p>
          <h2 className={cx(ui.title, styles.ctaTitle)}>
            On est <em className={cx(ui.accent, ui.accentSun)}>là.</em> Même à 3h du matin.
          </h2>
          <div className={styles.ctaActions}>
            <Link className={buttonClass()} href="/menu">
              Voir la carte <span aria-hidden="true">→</span>
            </Link>
            <a className={buttonClass({ variant: "ghostLight" })} href={whatsapp} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={18} /> Nous écrire
            </a>
          </div>
        </div>

        <div className={styles.grid}>
          <div className={styles.brand}>
            <Image className={styles.brandLogo} src="/images/brand/logo.webp" alt="Espace Jannat" width={72} height={72} />
            <p className={styles.brandText}>Jus pressés, za3za3, crêpes et cuisine de rue — faits avec cœur à Tanger.</p>
          </div>
          <div>
            <h3 className={styles.colTitle}>Explorer</h3>
            <Link className={link} href="/menu">
              La carte
            </Link>
            <Link className={link} href="/#journee">
              Notre journée
            </Link>
            <Link className={link} href="/#galerie">
              Galerie
            </Link>
            <Link className={link} href="/#reserver">
              Réserver
            </Link>
          </div>
          <div>
            <h3 className={styles.colTitle}>Contact</h3>
            <a className={link} href={telHref(settings.phone)}>
              {settings.phone}
            </a>
            <a className={link} href={`mailto:${settings.email}`}>
              {settings.email}
            </a>
            <a className={link} href={whatsapp} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          </div>
          <div>
            <h3 className={styles.colTitle}>Horaires</h3>
            <p className={cx(styles.item, styles.hours)}>
              <span className={ui.liveDot} /> Ouvert 24h/24
            </p>
            <p className={styles.item}>7 jours sur 7, toute l&apos;année.</p>
            {(settings.instagram || settings.facebook) && (
              <div className={styles.socials}>
                {settings.instagram && (
                  <a className={link} href={settings.instagram} target="_blank" rel="noreferrer">
                    Instagram
                  </a>
                )}
                {settings.facebook && (
                  <a className={link} href={settings.facebook} target="_blank" rel="noreferrer">
                    Facebook
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className={styles.wordmark} aria-hidden="true">
          Jannat
          <Star className={styles.wordmarkStar} />
        </div>

        <div className={styles.bottom}>
          <span>© {new Date().getFullYear()} Espace Jannat · Tanger</span>
          <nav className={styles.legal} aria-label="Informations légales">
            <Link className={styles.legalLink} href="/mentions-legales">
              Mentions légales
            </Link>
            <Link className={styles.legalLink} href="/confidentialite">
              Confidentialité
            </Link>
            <Link className={styles.legalLink} href="/accessibilite">
              Accessibilité
            </Link>
          </nav>
        </div>
      </div>
      <WhatsAppButton />
    </footer>
  );
}
