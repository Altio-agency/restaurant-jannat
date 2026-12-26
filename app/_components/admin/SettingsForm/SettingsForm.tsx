"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { api } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import type { SiteSettings } from "@/lib/settings-schema";
import { useAdmin } from "../AdminShell/AdminShell";
import a from "../AdminUi/admin.module.scss";

const FIELDS: { key: keyof SiteSettings; label: string; hint?: string; type?: string }[] = [
  { key: "phone", label: "Téléphone affiché", hint: "ex. +212 6 48 89 95 02", type: "tel" },
  { key: "whatsapp", label: "Numéro WhatsApp", hint: "Chiffres seulement, avec l'indicatif : 212648899502" },
  { key: "email", label: "Email", type: "email" },
  { key: "hoursNote", label: "Horaires", hint: "ex. Ouvert 24h/24, 7j/7" },
  { key: "addressStreet", label: "Adresse (rue et numéro)", hint: "Laissez vide pour n'afficher que la ville." },
  { key: "city", label: "Ville" },
  { key: "instagram", label: "Lien Instagram", hint: "https://instagram.com/… — vide pour cacher le lien", type: "url" },
  { key: "facebook", label: "Lien Facebook", hint: "https://facebook.com/… — vide pour cacher le lien", type: "url" },
];

/** Business details shown on the site (footer, contact section, WhatsApp buttons). Owner only. */
export function SettingsForm() {
  const { user, csrfToken } = useAdmin();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const owner = user.role === "OWNER";

  useEffect(() => {
    api<SiteSettings>("/api/admin/settings")
      .then(setSettings)
      .catch((caught) => setMessage({ ok: false, text: caught instanceof Error ? caught.message : "Erreur." }));
  }, []);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget)) as unknown as SiteSettings;
    try {
      setSettings(await api<SiteSettings>("/api/admin/settings", { method: "PUT", csrf: csrfToken, body }));
      setMessage({ ok: true, text: "Réglages enregistrés : le site est à jour." });
    } catch (caught) {
      setMessage({ ok: false, text: caught instanceof Error ? caught.message : "Échec." });
    }
  };

  return (
    <>
      <header className={a.header}>
        <div>
          <h1 className={a.title}>Réglages</h1>
          <p className={a.lede}>Les coordonnées affichées sur le site. Un lien vide n&apos;apparaît pas.</p>
        </div>
      </header>
      {!owner && <p className={a.info}>Seul le propriétaire peut modifier ces réglages.</p>}
      {settings && (
        <form className={a.card} onSubmit={save}>
          <fieldset disabled={!owner} className={a.grid}>
            {FIELDS.map((field) => (
              <label className={a.field} key={field.key}>
                <span className={a.label}>{field.label}</span>
                {field.hint && <span className={a.hint}>{field.hint}</span>}
                <input className={a.input} name={field.key} type={field.type ?? "text"} defaultValue={settings[field.key]} />
              </label>
            ))}
          </fieldset>
          {owner && (
            <div className={a.actions}>
              <button className={cx(a.button, a.primary)} type="submit">
                Enregistrer
              </button>
            </div>
          )}
        </form>
      )}
      {message && (
        <p className={message.ok ? a.success : a.error} role="status">
          {message.text}
        </p>
      )}
    </>
  );
}
