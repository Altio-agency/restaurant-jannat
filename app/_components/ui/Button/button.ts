import { cx } from "@/lib/cx";
import styles from "./Button.module.scss";

const variants = {
  primary: styles.primary,
  ghost: styles.ghost,
  ghostLight: styles.ghostLight,
  whatsapp: styles.whatsapp,
};

const sizes = { sm: styles.sm, md: undefined, lg: styles.lg };

type ButtonOptions = { variant?: keyof typeof variants; size?: keyof typeof sizes; block?: boolean; className?: string };

/** Class names for a button-looking <a>, <Link> or <button>. */
export function buttonClass({ variant = "primary", size = "md", block = false, className }: ButtonOptions = {}) {
  return cx(styles.button, variants[variant], sizes[size], block && styles.block, className);
}
