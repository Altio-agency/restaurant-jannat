import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import ui from "../ui.module.scss";
import styles from "./SectionHead.module.scss";

type SectionHeadProps = {
  kicker: string;
  title: ReactNode;
  intro?: ReactNode;
  /** On a dark background. */
  light?: boolean;
  /** Shown on the right of the title (stacked below on phones). */
  aside?: ReactNode;
};

/** Label + title (+ intro) that opens a section. */
export function SectionHead({ kicker, title, intro, light = false, aside }: SectionHeadProps) {
  const heading = (
    <>
      <p className={cx(ui.kicker, light && ui.kickerLight)}>{kicker}</p>
      <h2 className={cx(ui.title, aside ? styles.rowTitle : undefined)}>{title}</h2>
    </>
  );

  return (
    <header className={cx(styles.head, light && styles.light, aside ? styles.row : undefined)} data-reveal>
      {aside ? <div>{heading}</div> : heading}
      {intro && <p className={styles.intro}>{intro}</p>}
      {aside}
    </header>
  );
}
