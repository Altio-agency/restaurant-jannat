import Image from "next/image";
import { cx } from "@/lib/cx";
import styles from "./SpinBadge.module.scss";

/** Slowly spinning ring of text around the logo. */
export function SpinBadge({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cx(styles.badge, className)} aria-hidden="true">
      <svg className={styles.ring} viewBox="0 0 200 200">
        <defs>
          <path id="spin-badge-path" d="M100 100m-78 0a78 78 0 1 1 156 0a78 78 0 1 1-156 0" />
        </defs>
        <text className={styles.text}>
          <textPath href="#spin-badge-path" textLength="488">
            {text}
          </textPath>
        </text>
      </svg>
      <Image className={styles.logo} src="/images/brand/logo.webp" alt="" width={88} height={88} />
    </div>
  );
}
