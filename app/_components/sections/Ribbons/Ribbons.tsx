import { cx } from "@/lib/cx";
import { Marquee } from "../../ui/Marquee/Marquee";
import styles from "./Ribbons.module.scss";

export function Ribbons({ categories }: { categories: string[] }) {
  return (
    <div className={styles.ribbons} aria-hidden="true">
      <Marquee className={cx(styles.ribbon, styles.pink)} items={categories} />
      <Marquee
        className={cx(styles.ribbon, styles.citrus)}
        items={["Pressé devant vous", "Ouvert 24h/24", "Fait maison", "Tanger", "Servi avec le sourire"]}
        reverse
      />
    </div>
  );
}
