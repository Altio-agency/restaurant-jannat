"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import type { Me } from "@/lib/admin-client";
import { api } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import styles from "./AdminShell.module.scss";

type AdminContextValue = Me & { reload: () => Promise<unknown> };

const AdminContext = createContext<AdminContextValue | null>(null);

/** The signed-in user, the CSRF token, and `reload` (after a password or two-step change), for any admin component. */
export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin outside AdminShell");
  return value;
}

const links = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/carte", label: "La carte" },
  { href: "/admin/reglages", label: "Réglages", owner: true },
  { href: "/admin/equipe", label: "Équipe", owner: true },
  { href: "/admin/journal", label: "Journal", owner: true },
  { href: "/admin/compte", label: "Mon compte" },
];

export function AdminShell({ me, reload, children }: { me: Me; reload: () => Promise<unknown>; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const setup = me.scope !== "full";

  // A new account must change its password and turn on two-step first.
  useEffect(() => {
    if (setup && pathname !== "/admin/compte") router.replace("/admin/compte");
  }, [setup, pathname, router]);

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST", csrf: me.csrfToken }).catch(() => undefined);
    router.replace("/admin/connexion");
  };

  const visible = links.filter((link) => (!link.owner || me.user.role === "OWNER") && (!setup || link.href === "/admin/compte"));

  return (
    <AdminContext.Provider value={{ ...me, reload }}>
      <div className={styles.shell}>
        <a className="skipLink" href="#admin-contenu">
          Aller au contenu
        </a>
        <aside className={cx(styles.side, menuOpen && styles.sideOpen)}>
          <div className={styles.brand}>
            Espace <em className={styles.brandAccent}>Jannat</em>
            <small className={styles.brandTag}>Administration</small>
          </div>
          <button type="button" className={styles.menuToggle} onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="admin-nav">
            Menu
          </button>
          <nav className={styles.nav} id="admin-nav" aria-label="Administration">
            {visible.map((link) => {
              const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cx(styles.navLink, active && styles.navLinkActive)}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className={styles.user}>
            <span className={styles.userName}>{me.user.name}</span>
            <span className={styles.userRole}>{me.user.role === "OWNER" ? "Propriétaire" : "Équipe"}</span>
            <a className={styles.siteLink} href="/" target="_blank" rel="noreferrer">
              Voir le site ↗
            </a>
            <button type="button" className={styles.logout} onClick={logout}>
              Se déconnecter
            </button>
          </div>
        </aside>
        <main className={styles.main} id="admin-contenu" tabIndex={-1}>
          {children}
        </main>
      </div>
    </AdminContext.Provider>
  );
}
