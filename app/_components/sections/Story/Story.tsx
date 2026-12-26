import type { CSSProperties } from "react";
import Image from "next/image";
import { cx } from "@/lib/cx";
import { Star } from "../../ui/Star/Star";
import ui from "../../ui/ui.module.scss";
import styles from "./Story.module.scss";

const promises = [
  { title: "Des jus pressés", text: "Une rubrique entière de jus pressés, à côté des jus classiques, spéciaux et au litre." },
  { title: "Ouvert 24h/24", text: "Avant le travail, après la plage ou à la sortie d'une soirée — la porte est toujours ouverte." },
  { title: "Généreux & honnête", text: "Des portions qui rassasient et des prix doux, pensés pour revenir souvent." },
];

export function Story({ image }: { image: { src: string; alt: string } }) {
  return (
    <section className="section">
      <div className={cx("container", styles.grid)}>
        <div className={styles.art} data-reveal>
          <div className={styles.frame}>
            <Image className={styles.frameImage} src={image.src} alt={image.alt} fill sizes="(min-width: 1024px) 480px, 380px" />
          </div>
          <Star className={styles.star} />
          <p className={styles.word} lang="ar">
            جنات
          </p>
        </div>
        <div data-reveal style={{ "--reveal-delay": "140ms" } as CSSProperties}>
          <p className={ui.kicker}>Notre histoire</p>
          <h2 className={ui.title}>
            Jannat veut dire
            <br />
            <em className={ui.accent}>« les jardins ».</em>
          </h2>
          <p className={styles.lede}>
            Ceux du paradis, remplis de fruits, de fraîcheur et de partage. Nous avons voulu un lieu à leur image : coloré, généreux et ouvert à toute heure.
          </p>
          <ul className={styles.promises}>
            {promises.map((promise, index) => (
              <li className={styles.promise} key={promise.title}>
                <span className={styles.promiseIndex}>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className={styles.promiseTitle}>{promise.title}</h3>
                  <p className={styles.promiseText}>{promise.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
