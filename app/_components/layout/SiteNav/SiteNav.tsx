"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cx } from "@/lib/cx";
import { buttonClass } from "../../ui/Button/button";
import styles from "./SiteNav.module.scss";

const links = [
  { href: "/menu", label: "La carte" },
  { href: "/#journee", label: "Notre journée" },
  { href: "/#galerie", label: "Galerie" },
  { href: "/#infos", label: "Nous trouver" },
];

/** Floating header shared by every page: transparent at the top, a frosted pill once the page scrolls. */
export function SiteNav({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  // Hides while scrolling down, comes back on any scroll up. The class lives on
  // <html> so other sticky bars (the menu tabs) can slide up into the freed space.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (Math.abs(y - last) < 6) return;
      document.documentElement.classList.toggle("navHidden", y > last && y > 240);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.documentElement.classList.remove("navHidden");
    };
  }, []);

  // Locks the page behind the full-screen mobile menu.
  useEffect(() => {
    document.documentElement.classList.toggle("navLocked", open);
    return () => document.documentElement.classList.remove("navLocked");
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      {/* First focusable element of every public page. */}
      <a className="skipLink" href="#contenu">
        Aller au contenu
      </a>
      <header className={cx(styles.nav, tone === "dark" && styles.dark, scrolled && styles.scrolled, open && styles.open)}>
        <div className={styles.bar}>
          <Link className={styles.brand} href="/" onClick={close} aria-label="Accueil Espace Jannat">
            <Image className={styles.brandLogo} src="/images/brand/logo.webp" alt="" width={44} height={44} loading="eager" />
            <span className={styles.brandName}>
              Espace <em className={styles.brandAccent}>Jannat</em>
            </span>
          </Link>

          <nav className={styles.links} aria-label="Navigation principale">
            {links.map((link) => (
              <Link key={link.href} className={styles.link} href={link.href}>
                {link.label}
              </Link>
            ))}
          </nav>

          <Link className={buttonClass({ size: "sm", className: styles.cta })} href="/#reserver">
            Réserver
          </Link>

          <button
            type="button"
            className={styles.toggle}
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          >
            <i className={styles.toggleLine} />
            <i className={styles.toggleLine} />
          </button>
        </div>

        <div className={styles.mobile} id="mobile-nav" inert={!open}>
          <nav className={styles.mobileLinks} aria-label="Navigation mobile">
            {links.map((link, index) => (
              <Link
                key={link.href}
                className={styles.mobileLink}
                href={link.href}
                onClick={close}
                style={{ transitionDelay: open ? `${120 + index * 60}ms` : "0ms" }}
              >
                <small className={styles.mobileIndex}>0{index + 1}</small>
                {link.label}
              </Link>
            ))}
          </nav>
          <Link className={buttonClass()} href="/#reserver" onClick={close}>
            Réserver une table <span aria-hidden="true">→</span>
          </Link>
          <p className={styles.mobileNote}>Ouvert 24h/24 · 7j/7 · Tanger</p>
        </div>
      </header>
    </>
  );
}
