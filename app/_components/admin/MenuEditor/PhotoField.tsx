"use client";

import type { ChangeEvent } from "react";
import { useId, useState } from "react";
import Image from "next/image";
import { api } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import { useAdmin } from "../AdminShell/AdminShell";
import a from "../AdminUi/admin.module.scss";
import styles from "./MenuEditor.module.scss";

/** Shows a photo and lets staff upload a new one (re-encoded by the API) or remove it. */
export function PhotoField({
  value,
  onChange,
  kind,
  label,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  kind: "dish" | "photo";
  label: string;
}) {
  const { csrfToken } = useAdmin();
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file);
      const { url } = await api<{ url: string }>("/api/admin/uploads", { method: "POST", form, csrf: csrfToken });
      onChange(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.photoField}>
      <span className={cx(styles.thumb, kind === "photo" && styles.thumbWide)}>
        {value ? <Image src={value} alt="" fill sizes="96px" className={styles.thumbImage} /> : <span className={a.hint}>Pas de photo</span>}
      </span>
      <span className={styles.photoActions}>
        <label className={cx(a.button, a.small)} htmlFor={inputId} aria-busy={busy}>
          {busy ? "Envoi…" : value ? "Changer" : "Ajouter"}
          <span className="srOnly"> — {label}</span>
        </label>
        <input id={inputId} className="srOnly" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic" onChange={upload} disabled={busy} />
        {value && (
          <button type="button" className={cx(a.button, a.small)} onClick={() => onChange(null)}>
            Retirer
          </button>
        )}
      </span>
      {error && (
        <span className={a.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
