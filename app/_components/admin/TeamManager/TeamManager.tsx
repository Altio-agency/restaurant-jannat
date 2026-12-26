"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import { useAdmin } from "../AdminShell/AdminShell";
import a from "../AdminUi/admin.module.scss";

type Account = {
  id: string;
  email: string;
  name: string;
  role: "OWNER" | "STAFF";
  totpEnabled: boolean;
  mustChangePassword: boolean;
  disabled: boolean;
  lockedUntil: string | null;
};

/** Owner only: staff accounts with temporary passwords, roles, disable, reset access. */
export function TeamManager() {
  const { user, csrfToken } = useAdmin();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [secret, setSecret] = useState<{ who: string; password: string } | null>(null);

  const load = useCallback(() => {
    api<Account[]>("/api/admin/users")
      .then(setAccounts)
      .catch((caught) => setMessage({ ok: false, text: caught instanceof Error ? caught.message : "Erreur." }));
  }, []);
  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) setMessage({ ok: true, text: ok });
      load();
    } catch (caught) {
      setMessage({ ok: false, text: caught instanceof Error ? caught.message : "Échec." });
    }
  };

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    await act(async () => {
      const result = await api<{ user: Account; temporaryPassword: string }>("/api/admin/users", { method: "POST", csrf: csrfToken, body: data });
      setSecret({ who: result.user.email, password: result.temporaryPassword });
      form.reset();
    });
  };

  const reset = (account: Account) => {
    if (!window.confirm(`Réinitialiser l'accès de ${account.name} ? Son mot de passe et sa validation en deux étapes seront à refaire.`)) return;
    void act(async () => {
      const result = await api<{ temporaryPassword: string }>(`/api/admin/users/${account.id}/reset`, { method: "POST", csrf: csrfToken });
      setSecret({ who: account.email, password: result.temporaryPassword });
    });
  };

  return (
    <>
      <header className={a.header}>
        <div>
          <h1 className={a.title}>Équipe</h1>
          <p className={a.lede}>« Équipe » peut modifier la carte. « Propriétaire » gère aussi les comptes, les réglages et le journal.</p>
        </div>
      </header>

      {secret && (
        <div className={a.info} role="status">
          <p>
            Mot de passe temporaire pour <strong>{secret.who}</strong> (affiché une seule fois) :
          </p>
          <p className={a.mono}>{secret.password}</p>
          <p>
            Transmettez-le en personne ou par un canal sûr. À la première connexion, la personne choisira son mot de passe et activera la validation en deux
            étapes.
          </p>
          <button type="button" className={cx(a.button, a.small)} onClick={() => setSecret(null)}>
            J&apos;ai noté le mot de passe
          </button>
        </div>
      )}
      {message && (
        <p className={message.ok ? a.success : a.error} role="status">
          {message.text}
        </p>
      )}

      <section className={a.card} aria-labelledby="accounts-title">
        <h2 className={a.cardTitle} id="accounts-title">
          Comptes
        </h2>
        <div className={a.tableWrap}>
          <table className={a.table}>
            <thead>
              <tr>
                <th className={a.headCell}>Nom</th>
                <th className={a.headCell}>Rôle</th>
                <th className={a.headCell}>État</th>
                <th className={a.headCell}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const self = account.id === user.id;
                const locked = account.lockedUntil && new Date(account.lockedUntil) > new Date();
                return (
                  <tr key={account.id}>
                    <td className={a.cell}>
                      <strong>{account.name}</strong>
                      <br />
                      <span className={a.hint}>{account.email}</span>
                    </td>
                    <td className={a.cell}>
                      <select
                        className={a.input}
                        value={account.role}
                        disabled={self}
                        aria-label={`Rôle de ${account.name}`}
                        onChange={(event) =>
                          act(
                            () => api(`/api/admin/users/${account.id}`, { method: "PATCH", csrf: csrfToken, body: { role: event.target.value } }),
                            "Rôle modifié.",
                          )
                        }
                      >
                        <option value="STAFF">Équipe</option>
                        <option value="OWNER">Propriétaire</option>
                      </select>
                    </td>
                    <td className={a.cell}>
                      {account.disabled ? (
                        <span className={a.badge}>désactivé</span>
                      ) : locked ? (
                        <span className={cx(a.badge, a.badgeWarn)}>bloqué 15 min</span>
                      ) : account.mustChangePassword || !account.totpEnabled ? (
                        <span className={cx(a.badge, a.badgeWarn)}>première connexion à faire</span>
                      ) : (
                        <span className={cx(a.badge, a.badgeOk)}>actif</span>
                      )}
                    </td>
                    <td className={a.cell}>
                      {self ? (
                        <span className={a.hint}>Vous</span>
                      ) : (
                        <span className={a.actions}>
                          <button type="button" className={cx(a.button, a.small)} onClick={() => reset(account)}>
                            Réinitialiser l&apos;accès
                          </button>
                          <button
                            type="button"
                            className={cx(a.button, a.small)}
                            onClick={() =>
                              act(() => api(`/api/admin/users/${account.id}`, { method: "PATCH", csrf: csrfToken, body: { disabled: !account.disabled } }))
                            }
                          >
                            {account.disabled ? "Réactiver" : "Désactiver"}
                          </button>
                          <button
                            type="button"
                            className={cx(a.button, a.small, a.danger)}
                            onClick={() =>
                              window.confirm(`Supprimer le compte de ${account.name} ?`) &&
                              act(() => api(`/api/admin/users/${account.id}`, { method: "DELETE", csrf: csrfToken }), "Compte supprimé.")
                            }
                          >
                            Supprimer
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <form className={a.card} onSubmit={create}>
        <h2 className={a.cardTitle}>Ajouter un compte</h2>
        <div className={a.grid}>
          <label className={a.field}>
            <span className={a.label}>Nom</span>
            <input className={a.input} name="name" required maxLength={80} />
          </label>
          <label className={a.field}>
            <span className={a.label}>Email</span>
            <input className={a.input} name="email" type="email" required />
          </label>
          <label className={a.field}>
            <span className={a.label}>Rôle</span>
            <select className={a.input} name="role" defaultValue="STAFF">
              <option value="STAFF">Équipe (modifie la carte)</option>
              <option value="OWNER">Propriétaire (accès complet)</option>
            </select>
          </label>
        </div>
        <div className={a.actions}>
          <button className={cx(a.button, a.primary)} type="submit">
            Créer le compte
          </button>
        </div>
      </form>
    </>
  );
}
