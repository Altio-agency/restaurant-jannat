import Image from "next/image";
import type { Category } from "@/app/menu/dishes";
import { countItems, priceFrom } from "@/app/menu/dishes";
import { DishGroup } from "../DishList/DishList";
import styles from "./CategoryPanel.module.scss";

/** One category: photo header, rubric links, then every rubric with its dishes. */
export function CategoryPanel({ category, position, total }: { category: Category; position: number; total: number }) {
  const named = category.sections.filter((section) => section.name);
  return (
    <div className={styles.panel} data-tone={category.tone} id="menu-panel" role="tabpanel" aria-label={category.name}>
      <header className={styles.hero}>
        {category.image && <Image className={styles.image} src={category.image} alt="" fill sizes="(min-width: 1280px) 1240px, 100vw" />}
        <span className={styles.position}>
          {String(position + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
        <h2 className={styles.title}>{category.name}</h2>
        <p className={styles.meta}>
          {countItems(category)} recettes · dès {priceFrom(category)} dh
          {named.length > 1 && <> · {named.length} rubriques</>}
        </p>
      </header>

      {named.length > 1 && (
        <nav className={styles.subnav} aria-label={`Rubriques — ${category.name}`}>
          {named.map((section) => (
            <a className={styles.subnavLink} key={section.slug} href={`#g-${section.slug}`}>
              {section.name}
            </a>
          ))}
        </nav>
      )}

      {category.sections.map((section) => (
        <DishGroup key={section.slug} section={section} idPrefix="g" category={category} />
      ))}
    </div>
  );
}
