import type { CSSProperties } from "react";
import Image from "next/image";
import { cx } from "@/lib/cx";
import { SectionHead } from "../../ui/SectionHead/SectionHead";
import ui from "../../ui/ui.module.scss";
import styles from "./Gallery.module.scss";

export type GalleryPhoto = { src: string; alt: string };

export function Gallery({ photos, instagram }: { photos: GalleryPhoto[]; instagram?: string }) {
  return (
    <section className={cx("section", styles.gallery)} id="galerie">
      <div className="container">
        <SectionHead
          kicker="Galerie"
          title={
            <>
              Venez comme vous êtes,
              <br />
              <em className={ui.accent}>restez un moment.</em>
            </>
          }
          aside={
            instagram ? (
              <a className={ui.linkArrow} href={instagram} target="_blank" rel="noreferrer">
                Suivez-nous sur Instagram <span aria-hidden="true">↗</span>
              </a>
            ) : undefined
          }
        />
        <div className={styles.grid}>
          {photos.map((photo, index) => (
            <figure
              key={photo.src}
              className={cx(styles.item, index === 0 && styles.featured)}
              data-reveal
              style={{ "--reveal-delay": `${index * 80}ms` } as CSSProperties}
            >
              <Image
                className={styles.image}
                src={photo.src}
                alt={photo.alt}
                fill
                sizes={index === 0 ? "(min-width: 768px) 620px, 100vw" : "(min-width: 768px) 310px, 50vw"}
              />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
