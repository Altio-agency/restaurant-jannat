import type { CSSProperties } from "react";
import Link from "next/link";
import type { Category } from "@/app/menu/dishes";
import { findCategory } from "@/app/menu/dishes";
import { cx } from "@/lib/cx";
import { SectionHead } from "../../ui/SectionHead/SectionHead";
import ui from "../../ui/ui.module.scss";
import styles from "./Journey.module.scss";

const delay = (ms: number) => ({ "--reveal-delay": `${ms}ms` }) as CSSProperties;

/** A day at Jannat, each moment pointing at the part of the menu that fits it. */
const day = [
  {
    time: "07:00",
    title: "Le réveil",
    slug: "petit-dejeuner",
    text: "Msemen, harcha, baghrir tout chauds, omelettes et formules complètes pour bien commencer.",
  },
  {
    time: "12:30",
    title: "La pause déj'",
    slug: "fast-food-et-plats",
    text: "Pizzas, tacos, burgers, pâtes, tajine et couscous — rapide, généreux, fait minute.",
  },
  { time: "16:30", title: "Le goûter", slug: "crepes-et-pancakes", text: "Crêpes nappées, pancakes moelleux et un jus pressé devant vous pour la route." },
  { time: "02:00", title: "La nuit blanche", slug: "za3za3", text: "Tanger ne dort jamais, nous non plus. Un za3za3 bien chargé, à n'importe quelle heure." },
];

export function Journey({ menu }: { menu: Category[] }) {
  return (
    <section className={cx("section", styles.journey)} id="journee">
      <div className="container">
        <SectionHead
          light
          kicker="Une journée chez Jannat"
          title={
            <>
              Une envie
              <br />
              <em className={ui.accent}>pour chaque heure.</em>
            </>
          }
          intro="On n'éteint jamais la lumière. Voici à quoi ressemblent nos 24 heures."
        />

        <ol className={styles.track}>
          {day.map((moment, index) => {
            const category = findCategory(menu, moment.slug);
            return (
              <li key={moment.time} className={styles.step} data-reveal style={delay(index * 110)}>
                <span className={styles.time}>{moment.time}</span>
                <h3 className={styles.title}>{moment.title}</h3>
                <p className={styles.text}>{moment.text}</p>
                {category && (
                  <Link className={cx(ui.linkArrow, ui.linkArrowLight)} href={`/menu/${category.slug}`}>
                    {category.name} <span aria-hidden="true">→</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
