"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { bookingMessage, whatsappLink } from "@/lib/booking";
import { cx } from "@/lib/cx";
import { buttonClass } from "../../ui/Button/button";
import { WhatsAppIcon } from "../../ui/WhatsAppIcon/WhatsAppIcon";
import ui from "../../ui/ui.module.scss";
import styles from "./ReserveForm.module.scss";

const today = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

/**
 * There's no booking backend, so the form composes a ready-to-send WhatsApp
 * message instead — the request lands straight in the restaurant's chat.
 */
export function ReserveForm({ whatsapp }: { whatsapp: string }) {
  const [guests, setGuests] = useState(2);
  const [sent, setSent] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const message = bookingMessage({
      name: String(data.get("name") ?? ""),
      date: String(data.get("date") ?? ""),
      time: String(data.get("time") ?? ""),
      guests,
      note: String(data.get("note") ?? ""),
    });
    window.open(whatsappLink(message, whatsapp), "_blank", "noopener");
    setSent(true);
  };

  return (
    <form className={styles.card} onSubmit={handleSubmit}>
      <div>
        <span className={cx(ui.kicker, styles.kicker)}>Réservation express</span>
        <p className={styles.intro}>Remplissez, envoyez : votre demande arrive directement sur notre WhatsApp.</p>
      </div>

      <label className={styles.field}>
        <span className={styles.label}>Votre nom</span>
        <input className={styles.input} required name="name" autoComplete="name" placeholder="Prénom & nom" />
      </label>

      <div className={styles.row}>
        <label className={styles.field}>
          <span className={styles.label}>Date</span>
          {/* "Today" is set on focus, in the guest's own time zone (the server's may differ). */}
          <input className={styles.input} required type="date" name="date" onFocus={(event) => (event.currentTarget.min = today())} />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Heure</span>
          <input className={styles.input} required type="time" name="time" defaultValue="20:00" />
        </label>
      </div>

      <div className={styles.field}>
        <span className={styles.label} id="guests-label">
          Convives
        </span>
        <div className={styles.stepper} role="group" aria-labelledby="guests-label">
          <button
            className={styles.step}
            type="button"
            onClick={() => setGuests((n) => Math.max(1, n - 1))}
            aria-label="Retirer une personne"
            disabled={guests <= 1}
          >
            −
          </button>
          <output className={styles.count} aria-live="polite">
            {guests} <small className={styles.countUnit}>pers.</small>
          </output>
          <button
            className={styles.step}
            type="button"
            onClick={() => setGuests((n) => Math.min(30, n + 1))}
            aria-label="Ajouter une personne"
            disabled={guests >= 30}
          >
            +
          </button>
        </div>
      </div>

      <label className={styles.field}>
        <span className={styles.label}>
          Une précision ? <em className={styles.optional}>(facultatif)</em>
        </span>
        <textarea className={cx(styles.input, styles.textarea)} name="note" rows={2} placeholder="Anniversaire, chaise bébé, allergie…" />
      </label>

      <button className={buttonClass({ variant: "whatsapp", block: true })} type="submit">
        <WhatsAppIcon size={20} /> {sent ? "Renvoyer la demande" : "Envoyer sur WhatsApp"}
      </button>
      <p className={styles.foot} aria-live="polite">
        {sent
          ? "WhatsApp s'est ouvert avec votre message — il ne reste qu'à appuyer sur envoyer."
          : "Aucun compte requis. Vos informations ne sont envoyées qu'à nous."}
      </p>
    </form>
  );
}
