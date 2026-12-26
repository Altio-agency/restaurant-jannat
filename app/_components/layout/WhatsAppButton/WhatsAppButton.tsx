import { getSettings } from "@/lib/data-source";
import { WhatsAppIcon } from "../../ui/WhatsAppIcon/WhatsAppIcon";
import styles from "./WhatsAppButton.module.scss";

/** Floating WhatsApp shortcut, on every page. */
export async function WhatsAppButton() {
  const { whatsapp } = await getSettings();
  return (
    <a className={styles.button} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" aria-label="Discuter sur WhatsApp">
      <WhatsAppIcon size={28} />
    </a>
  );
}
