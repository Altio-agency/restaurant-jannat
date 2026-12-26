"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/admin-client";
import a from "../AdminUi/admin.module.scss";
import { describeAction } from "../Dashboard/describe";

type Entry = { id: string; action: string; entity: string; detail: string; createdAt: string; user: { name: string; email: string } | null };

/** Owner only: the last 200 changes and sign-ins (who, what, when). */
export function AuditLog() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Entry[]>("/api/admin/audit?limit=200")
      .then(setEntries)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Erreur."));
  }, []);

  return (
    <>
      <header className={a.header}>
        <div>
          <h1 className={a.title}>Journal</h1>
          <p className={a.lede}>Qui a modifié quoi, et quand. Les 200 dernières actions.</p>
        </div>
      </header>
      {error && <p className={a.error}>{error}</p>}
      {entries && (
        <section className={a.card}>
          <div className={a.tableWrap}>
            <table className={a.table}>
              <thead>
                <tr>
                  <th className={a.headCell}>Date</th>
                  <th className={a.headCell}>Personne</th>
                  <th className={a.headCell}>Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className={a.cell}>{new Date(entry.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                    <td className={a.cell}>{entry.user?.name ?? "—"}</td>
                    <td className={a.cell}>{describeAction(entry)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
