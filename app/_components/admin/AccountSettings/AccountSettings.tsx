"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import { useAdmin } from "../AdminShell/AdminShell";
import a from "../AdminUi/admin.module.scss";

/** Password change and two-step setup. A new account is sent here until both are done. */
export function AccountSettings() {
  const { user, scope, totpRequired, csrfToken, reload } = useAdmin();
  const router = useRouter();
  const [passwordMessage, setPasswordMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [totp, setTotp] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpMessage, setTotpMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("next") !== data.get("confirm")) return setPasswordMessage({ ok: false, text: "Les deux nouveaux mots de passe ne sont pas identiques." });
    try {
      await api("/api/auth/password", { method: "POST", csrf: csrfToken, body: { current: data.get("current"), next: data.get("next") } });
      form.reset();
      setPasswordMessage({ ok: true, text: "Mot de passe changé. Vos autres sessions ont été fermées." });
      await reload();
    } catch (error) {
      setPasswordMessage({ ok: false, text: error instanceof Error ? error.message : "Échec." });
    }
  };

  const startTotp = async () => {
    try {
      setTotp(await api("/api/auth/totp/setup", { method: "POST", csrf: csrfToken }));
    } catch (error) {
      setTotpMessage({ ok: false, text: error instanceof Error ? error.message : "Échec." });
    }
  };

  const confirmTotp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s/g, "");
    try {
      const result = await api<{ scope: string }>("/api/auth/totp/confirm", { method: "POST", csrf: csrfToken, body: { code } });
      setTotp(null);
      setTotpMessage({ ok: true, text: "Validation en deux étapes activée." });
      await reload();
      if (result.scope === "full") router.replace("/admin");
    } catch (error) {
      setTotpMessage({ ok: false, text: error instanceof Error ? error.message : "Échec." });
    }
  };

  return (
    <>
      <header className={a.header}>
        <div>
          <h1 className={a.title}>Mon compte</h1>
          <p className={a.lede}>
            {user.name} · {user.email}
          </p>
        </div>
      </header>

      {scope !== "full" && (
        <p className={a.info} role="status">
          Avant d&apos;utiliser l&apos;administration : {user.mustChangePassword && "choisissez votre propre mot de passe"}
          {user.mustChangePassword && totpRequired && !user.totpEnabled && " et "}
          {totpRequired && !user.totpEnabled && "activez la validation en deux étapes"}.
        </p>
      )}

      <section className={a.card} aria-labelledby="password-title">
        <h2 className={a.cardTitle} id="password-title">
          Mot de passe {user.mustChangePassword && <span className={cx(a.badge, a.badgeWarn)}>temporaire, à changer</span>}
        </h2>
        <form onSubmit={changePassword}>
          <div className={a.grid}>
            <label className={a.field}>
              <span className={a.label}>Mot de passe actuel</span>
              <input className={a.input} name="current" type="password" autoComplete="current-password" required />
            </label>
            <span />
            <label className={a.field}>
              <span className={a.label}>Nouveau mot de passe</span>
              <span className={a.hint}>12 caractères minimum. Une phrase de plusieurs mots fonctionne bien.</span>
              <input className={a.input} name="next" type="password" autoComplete="new-password" minLength={12} required />
            </label>
            <label className={a.field}>
              <span className={a.label}>Confirmer</span>
              <span className={a.hint}>&nbsp;</span>
              <input className={a.input} name="confirm" type="password" autoComplete="new-password" minLength={12} required />
            </label>
          </div>
          <div className={a.actions}>
            <button className={cx(a.button, a.primary)} type="submit">
              Changer le mot de passe
            </button>
          </div>
          {passwordMessage && (
            <p className={passwordMessage.ok ? a.success : a.error} role="status">
              {passwordMessage.text}
            </p>
          )}
        </form>
      </section>

      <section className={a.card} aria-labelledby="totp-title">
        <h2 className={a.cardTitle} id="totp-title">
          Validation en deux étapes{" "}
          {user.totpEnabled ? (
            <span className={cx(a.badge, a.badgeOk)}>active</span>
          ) : (
            <span className={cx(a.badge, a.badgeWarn)}>{totpRequired ? "obligatoire" : "recommandée"}</span>
          )}
        </h2>
        {user.totpEnabled ? (
          <p className={a.lede}>
            Un code de votre téléphone est demandé à chaque connexion. Téléphone perdu ? Le propriétaire peut réinitialiser votre accès depuis « Équipe ».
          </p>
        ) : totp ? (
          <form onSubmit={confirmTotp}>
            <ol className={a.lede}>
              <li>Installez une application d&apos;authentification (Google Authenticator, Microsoft Authenticator, Aegis…).</li>
              <li>
                Ajoutez un compte avec cette clé (ou{" "}
                <a href={totp.otpauthUrl} className={a.label}>
                  touchez ce lien sur votre téléphone
                </a>
                ) :
              </li>
            </ol>
            <p className={cx(a.mono, a.card)}>{totp.secret.match(/.{1,4}/g)?.join(" ")}</p>
            <label className={a.field}>
              <span className={a.label}>Code affiché par l&apos;application</span>
              <input
                className={cx(a.input, a.mono)}
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]{6,7}"
                maxLength={7}
                required
              />
            </label>
            <div className={a.actions}>
              <button className={cx(a.button, a.primary)} type="submit">
                Activer
              </button>
            </div>
          </form>
        ) : (
          <div className={a.actions}>
            <button className={cx(a.button, a.primary)} type="button" onClick={startTotp}>
              Configurer maintenant
            </button>
          </div>
        )}
        {totpMessage && (
          <p className={totpMessage.ok ? a.success : a.error} role="status">
            {totpMessage.text}
          </p>
        )}
      </section>
    </>
  );
}
