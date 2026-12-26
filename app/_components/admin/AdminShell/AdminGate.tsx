"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Me } from "@/lib/admin-client";
import { api, ApiError } from "@/lib/admin-client";
import { AdminShell } from "./AdminShell";
import styles from "./AdminShell.module.scss";

/** Loads the signed-in account; no session → login page. Nothing of the panel is shown before that. */
export function AdminGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(
    () =>
      api<Me>("/api/auth/me")
        .then(setMe)
        .catch((caught) => {
          if (caught instanceof ApiError && caught.status === 401) router.replace("/admin/connexion");
          else setError(caught instanceof Error ? caught.message : "Erreur.");
        }),
    [router],
  );

  useEffect(() => {
    api<Me>("/api/auth/me")
      .then(setMe)
      .catch((caught) => {
        if (caught instanceof ApiError && caught.status === 401) router.replace("/admin/connexion");
        else setError(caught instanceof Error ? caught.message : "Erreur.");
      });
  }, [router]);

  if (error) return <p className={styles.gate}>{error}</p>;
  if (!me) return <p className={styles.gate}>Chargement…</p>;
  return (
    <AdminShell me={me} reload={load}>
      {children}
    </AdminShell>
  );
}
