import { cx } from "@/lib/cx";
import styles from "./Marquee.module.scss";

/** Infinite ticker; the content is doubled so the loop has no seam. */
export function Marquee({ items, className, reverse = false }: { items: string[]; className?: string; reverse?: boolean }) {
  const run = items.flatMap((item) => [item, "✦"]);
  return (
    <div className={cx(styles.marquee, className)} aria-hidden="true">
      <div className={cx(styles.track, reverse && styles.reverse)}>
        {[0, 1].map((copy) => (
          <span className={styles.run} key={copy}>
            {run.map((item, index) => (
              <b className={styles.item} key={index}>
                {item}
              </b>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
