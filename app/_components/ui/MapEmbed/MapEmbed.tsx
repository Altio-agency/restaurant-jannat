"use client";

import { useState } from "react";
import Link from "next/link";
import { cx } from "@/lib/cx";
import { buttonClass } from "../Button/button";
import { Star } from "../Star/Star";
import ui from "../ui.module.scss";
import styles from "./MapEmbed.module.scss";

/**
 * Google Maps sets its own cookies as soon as it loads, so the map is only
 * loaded after the visitor asks for it (privacy: no third-party cookies
 * without consent). The directions link works without loading anything.
 */
export function MapEmbed({ embedUrl, directionsUrl, title }: { embedUrl: string; directionsUrl: string; title: string }) {
  const [shown, setShown] = useState(false);

  if (shown) {
    return <iframe className={styles.frame} src={embedUrl} title={title} referrerPolicy="no-referrer-when-downgrade" />;
  }

  return (
    <div className={styles.placeholder}>
      <Star className={styles.star} />
      <p className={styles.text}>
        La carte est fournie par Google Maps, qui dépose ses propres cookies. Elle ne se charge que si vous le demandez.{" "}
        <Link className={styles.policy} href="/confidentialite">
          En savoir plus
        </Link>
      </p>
      <div className={styles.actions}>
        <button type="button" className={buttonClass()} onClick={() => setShown(true)}>
          Afficher la carte
        </button>
        <a className={cx(ui.linkArrow)} href={directionsUrl} target="_blank" rel="noreferrer">
          Ouvrir dans Google Maps <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>
  );
}
