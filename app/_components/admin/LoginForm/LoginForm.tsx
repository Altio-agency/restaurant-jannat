"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import a from "../AdminUi/admin.module.scss";
import styles from "./LoginForm.module.scss";

export function LoginForm() {
  const router = useRouter();
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: { email: data.get("email"), password: data.get("password"), code: needCode ? String(data.get("code") ?? "").replace(/\s/g, "") : undefined },
      });
      router.replace("/admin");
    } catch (caught) {
      if (caught instanceof ApiError && caught.data.totpRequired) {
        setNeedCode(true);
        setError("");
      } else {
        setError(caught instanceof Error ? caught.message : "Connexion impossible.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={styles.page} id="contenu">
      <form className={styles.card} onSubmit={submit}>
        <p className={styles.brand}>
          Espace <em className={styles.brandAccent}>Jannat</em>
        </p>
        <h1 className={styles.title}>Administration</h1>

        <label className={a.field}>
          <span className={a.label}>Email</span>
          <input className={a.input} name="email" type="email" autoComplete="username" required readOnly={needCode} />
        </label>
        <label className={a.field}>
          <span className={a.label}>Mot de passe</span>
          <input className={a.input} name="password" type="password" autoComplete="current-password" required readOnly={needCode} />
        </label>
        {needCode && (
          <label className={a.field}>
            <span className={a.label}>Code à 6 chiffres</span>
            <span className={a.hint}>Ouvrez votre application d&apos;authentification (Google Authenticator, Microsoft Authenticator…).</span>
            <input
              className={cx(a.input, a.mono)}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              required
              autoFocus
            />
          </label>
        )}

        {error && (
          <p className={a.error} role="alert">
            {error}
          </p>
        )}
        <button className={cx(a.button, a.primary, styles.submit)} type="submit" disabled={busy}>
          {busy ? "Vérification…" : needCode ? "Valider le code" : "Se connecter"}
        </button>
        <p className={a.hint}>
          Après 5 essais incorrects, le compte est bloqué 15 minutes. Mot de passe oublié : demandez au propriétaire de le réinitialiser.
        </p>
      </form>
    </main>
  );
}
