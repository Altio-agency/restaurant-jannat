"use client";

import { useEffect, useRef } from "react";
import { orderMessage, whatsappLink } from "@/lib/booking";
import { formatPrice } from "@/lib/price";
import { buttonClass } from "../../ui/Button/button";
import { WhatsAppIcon } from "../../ui/WhatsAppIcon/WhatsAppIcon";
import type { Opened } from "../DishList/DishList";
import { DishPhoto, photoOf } from "../DishList/DishList";
import styles from "./DishSheet.module.scss";

/** Big photo + details for one dish, with a one-tap WhatsApp order. Uses the native <dialog> for focus trapping and Esc. */
export function DishSheet({ opened, onClose, whatsapp }: { opened: Opened | null; onClose: () => void; whatsapp: string }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (opened && !dialog.open) dialog.showModal();
    if (!opened && dialog.open) dialog.close();
  }, [opened]);

  const item = opened?.item;

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      data-tone={opened?.category.tone ?? "blush"}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      aria-label={item?.name}
    >
      {opened && item && (
        <div className={styles.card}>
          <div className={styles.photo}>
            <DishPhoto src={photoOf(item, opened.category)} size={480} className={styles.image} />
            <button type="button" className={styles.close} onClick={onClose} aria-label="Fermer">
              ×
            </button>
            <span className={styles.category}>{opened.category.name}</span>
          </div>
          <div className={styles.body}>
            <span className={styles.number}>N° {item.number}</span>
            <h3 className={styles.title}>{item.name}</h3>
            {item.lines.map((line) => (
              <p className={styles.line} key={line}>
                {line}
              </p>
            ))}
            <div className={styles.foot}>
              <span className={styles.price}>
                {formatPrice(item.price)}
                <small className={styles.priceUnit}>dh</small>
              </span>
              {item.available ? (
                <a className={buttonClass({ variant: "whatsapp" })} href={whatsappLink(orderMessage(item), whatsapp)} target="_blank" rel="noreferrer">
                  <WhatsAppIcon size={18} /> Commander
                </a>
              ) : (
                <span className={styles.soldOut}>Épuisé pour le moment</span>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
