import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/app/menu/dishes";
import { countItems, priceFrom } from "@/app/menu/dishes";
import { SectionHead } from "../../ui/SectionHead/SectionHead";
import ui from "../../ui/ui.module.scss";
import styles from "./Universes.module.scss";

const delay = (ms: number) => ({ "--reveal-delay": `${ms}ms` }) as CSSProperties;

/** One card per menu category, linking to that category's page. */
export function Universes({ menu }: { menu: Category[] }) {
  return (
    <section className="section" id="carte">
      <div className="container">
        <SectionHead
          kicker="La carte"
          title={
            <>
              {menu.length} univers,
              <br />
              <em className={ui.accent}>une seule adresse.</em>
            </>
          }
          intro="Du premier café au dernier za3za3, chaque envie a son coin sur la carte. Touchez un univers pour l'ouvrir."
        />

        <div className={styles.grid}>
          {menu.map((category, index) => (
            <Link
              key={category.slug}
              href={`/menu/${category.slug}`}
              className={styles.card}
              data-tone={category.tone}
              data-reveal
              style={delay((index % 4) * 70)}
            >
              {category.image && (
                <Image
                  className={styles.image}
                  src={category.image}
                  alt=""
                  fill
                  sizes={index === 0 ? "(min-width: 1024px) 620px, 100vw" : "(min-width: 1024px) 310px, 50vw"}
                />
              )}
              <span className={styles.index}>{String(index + 1).padStart(2, "0")}</span>
              <span className={styles.body}>
                <strong className={styles.name}>{category.name}</strong>
                <span className={styles.meta}>
                  {countItems(category)} recettes · dès {priceFrom(category)} dh
                </span>
              </span>
              <span className={styles.arrow} aria-hidden="true">
                ↗
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
