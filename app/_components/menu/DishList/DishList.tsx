"use client";

import type { CSSProperties } from "react";
import { createContext, useContext } from "react";
import Image from "next/image";
import type { Category, MenuItem, MenuSection } from "@/app/menu/dishes";
import { formatPrice } from "@/lib/price";
import styles from "./DishList.module.scss";

export type Opened = { item: MenuItem; category: Category };

/** Lets any dish open the detail sheet without threading a callback through every level. */
export const OpenDish = createContext<(opened: Opened) => void>(() => {});

/** A dish's own photo, falling back to its category's photo for dishes added without one. */
export const photoOf = (item: MenuItem, category: Category) => item.image ?? category.image;

/** Pre-built photos get the right width from lib/image-loader.ts; any other path or URL is shown as-is. */
export function DishPhoto({ src, size, className }: { src?: string; size: number; className: string }) {
  if (!src) return <span className={className} aria-hidden="true" />;
  return <Image className={className} src={src} alt="" width={size} height={size} sizes={`${size}px`} />;
}

function DishCard({ item, index, category }: { item: MenuItem; index: number; category: Category }) {
  const open = useContext(OpenDish);
  // Caps the entrance stagger so long lists don't take seconds to finish popping in.
  const style = { "--i": Math.min(index, 12) } as CSSProperties;
  return (
    <button
      type="button"
      className={item.available ? styles.dish : `${styles.dish} ${styles.soldOut}`}
      style={style}
      onClick={() => open({ item, category })}
      aria-haspopup="dialog"
    >
      <span className={styles.photo}>
        <DishPhoto src={photoOf(item, category)} size={96} className={styles.image} />
        <span className={styles.number}>{item.number}</span>
      </span>
      <span className={styles.main}>
        <span className={styles.head}>
          <span className={styles.name}>{item.name}</span>
          <span className={styles.leader} aria-hidden="true" />
          <span className={styles.price}>
            {formatPrice(item.price)}
            <small className={styles.priceUnit}>dh</small>
          </span>
        </span>
        {item.lines.map((line) => (
          <span className={styles.line} key={line}>
            {line}
          </span>
        ))}
        {!item.available && <span className={styles.soldOutLabel}>Épuisé</span>}
      </span>
    </button>
  );
}

/** A rubric (e.g. "Pizza") with its dishes. */
export function DishGroup({ section, idPrefix, category, compact = false }: { section: MenuSection; idPrefix: string; category: Category; compact?: boolean }) {
  return (
    <section className={compact ? `${styles.group} ${styles.groupCompact}` : styles.group} id={`${idPrefix}-${section.slug}`}>
      {section.name && (
        <h3 className={styles.groupTitle}>
          {section.name}
          <span className={styles.groupCount}>{section.items.length}</span>
        </h3>
      )}
      <div className={styles.grid}>
        {section.items.map((item, index) => (
          <DishCard key={item.number} item={item} index={index} category={category} />
        ))}
      </div>
    </section>
  );
}
