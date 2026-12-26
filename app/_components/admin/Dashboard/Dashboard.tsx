"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import { useAdmin } from "../AdminShell/AdminShell";
import a from "../AdminUi/admin.module.scss";
import { describeAction } from "./describe";
import styles from "./Dashboard.module.scss";

type DashboardData = {
  counts: { categories: number; hiddenCategories: number; items: number; soldOut: number; stockPhotos: number; noPhoto: number };
  checklist: { id: string; label: string; done: boolean; href: string }[];
  recent: { id: string; action: string; entity: string; detail: string; createdAt: string; user: { name: string } | null }[];
};

export function Dashboard() {
  const { user } = useAdmin();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardData>("/api/admin/dashboard")
      .then(setData)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Erreur."));
  }, []);

  const stats = data && [
    { label: "Plats sur la carte", value: data.counts.items },
    { label: "Catégories", value: data.counts.categories, note: data.counts.hiddenCategories ? `${data.counts.hiddenCategories} masquée(s)` : undefined },
    { label: "Plats épuisés", value: data.counts.soldOut },
    { label: "Photos de démonstration", value: data.counts.stockPhotos, note: "à remplacer par vos photos" },
  ];
  const todo = data?.checklist.filter((entry) => !entry.done) ?? [];

  return (
    <>
      <header className={a.header}>
        <div>
          <h1 className={a.title}>Bonjour {user.name.split(" ")[0]}</h1>
          <p className={a.lede}>Ce qui se passe sur votre carte en ligne.</p>
        </div>
        <Link className={cx(a.button, a.primary)} href="/admin/carte">
          Modifier la carte
        </Link>
      </header>

      {error && <p className={a.error}>{error}</p>}
      {!data && !error && <p className={a.lede}>Chargement…</p>}

      {data && stats && (
        <>
          <section className={styles.stats} aria-label="Chiffres clés">
            {stats.map((stat) => (
              <div className={styles.stat} key={stat.label}>
                <span className={styles.statValue}>{stat.value}</span>
                <span className={styles.statLabel}>{stat.label}</span>
                {stat.note && <span className={a.hint}>{stat.note}</span>}
              </div>
            ))}
          </section>

          <div className={styles.columns}>
            <section className={a.card} aria-labelledby="todo-title">
              <h2 className={a.cardTitle} id="todo-title">
                Avant la mise en ligne {todo.length === 0 && <span className={cx(a.badge, a.badgeOk)}>tout est prêt</span>}
              </h2>
              <ul className={styles.checklist}>
                {data.checklist.map((entry) => (
                  <li key={entry.id} className={cx(styles.check, entry.done && styles.checkDone)}>
                    <span aria-hidden="true">{entry.done ? "✓" : "○"}</span>
                    {entry.done || user.role !== "OWNER" ? (
                      <span>{entry.label}</span>
                    ) : (
                      <Link href={entry.href} className={styles.checkLink}>
                        {entry.label}
                      </Link>
                    )}
                    <span className="srOnly">{entry.done ? "fait" : "à faire"}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={a.card} aria-labelledby="recent-title">
              <h2 className={a.cardTitle} id="recent-title">
                Dernières modifications
              </h2>
              {data.recent.length === 0 ? (
                <p className={a.lede}>Aucune modification pour l&apos;instant.</p>
              ) : (
                <ul className={styles.recent}>
                  {data.recent.map((entry) => (
                    <li key={entry.id} className={styles.recentItem}>
                      <span>{describeAction(entry)}</span>
                      <span className={a.hint}>
                        {entry.user?.name ?? "—"} · {new Date(entry.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {user.role === "OWNER" && (
                <Link className={cx(a.button, a.small)} href="/admin/journal">
                  Tout le journal
                </Link>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
