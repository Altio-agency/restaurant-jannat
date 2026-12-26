"use client";

import type { KeyboardEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { Category } from "@/app/menu/dishes";
import { countItems, matches } from "@/app/menu/dishes";
import { cx } from "@/lib/cx";
import { buttonClass } from "../../ui/Button/button";
import { CategoryPanel } from "../CategoryPanel/CategoryPanel";
import type { Opened } from "../DishList/DishList";
import { DishGroup, OpenDish } from "../DishList/DishList";
import { DishSheet } from "../DishSheet/DishSheet";
import styles from "./MenuBrowser.module.scss";

/**
 * Client half of /menu: one category on screen at a time (tabs), plus a
 * search across the whole card. The menu data itself comes from the server
 * component that renders this.
 */
export function MenuBrowser({ menu, initialSlug, whatsapp }: { menu: Category[]; initialSlug?: string; whatsapp: string }) {
  const [active, setActive] = useState(initialSlug ?? menu[0]?.slug);
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState<Opened | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const search = query.trim();

  const results = useMemo(() => {
    if (!search) return [];
    return menu
      .map((category) => ({
        ...category,
        sections: category.sections
          .map((section) => ({ ...section, items: section.items.filter((item) => matches(item, search)) }))
          .filter((section) => section.items.length),
      }))
      .filter((category) => category.sections.length);
  }, [menu, search]);

  const resultCount = results.reduce((sum, category) => sum + countItems(category), 0);
  const index = Math.max(
    0,
    menu.findIndex((category) => category.slug === active),
  );
  const current = menu[index];

  // Keeps the selected tab visible in the horizontally-scrolling tab strip.
  useEffect(() => {
    const strip = tabsRef.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !tab) return;
    strip.scrollTo({ left: tab.offsetLeft - strip.clientWidth / 2 + tab.clientWidth / 2, behavior: "smooth" });
  }, [active, search]);

  const select = (slug: string, focus = false) => {
    setActive(slug);
    setQuery("");
    // Shareable, refresh-safe URL (the /menu/[slug] route renders this same browser).
    window.history.replaceState(null, "", `/menu/${slug}`);
    // If the guest has scrolled into a long list, bring the new category's header into view.
    const anchor = anchorRef.current;
    if (anchor) {
      const top = anchor.getBoundingClientRect().top + window.scrollY;
      if (window.scrollY > top) window.scrollTo({ top, behavior: "smooth" });
    }
    if (focus) requestAnimationFrame(() => tabsRef.current?.querySelector<HTMLElement>(`[data-slug="${slug}"]`)?.focus());
  };

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    select(menu[(index + step + menu.length) % menu.length].slug, true);
  };

  if (!menu.length) {
    return (
      <div className={cx("container", styles.empty)}>
        <p>La carte est vide pour le moment.</p>
      </div>
    );
  }

  const prev = menu[index - 1];
  const next = menu[index + 1];

  return (
    <OpenDish.Provider value={setOpened}>
      <div>
        <div className="container">
          <label className={styles.search}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <span className="srOnly">Rechercher dans la carte</span>
            <input
              className={styles.searchInput}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Une envie ? Crêpe, avocat, tacos, 104…"
              type="search"
            />
            {search && (
              <button className={styles.searchClear} type="button" onClick={() => setQuery("")}>
                Effacer
              </button>
            )}
          </label>
        </div>

        <div ref={anchorRef} />
        <div className={styles.bar}>
          <div className="container">
            <div className={styles.tabs} role="tablist" aria-label="Univers de la carte" ref={tabsRef} onKeyDown={onTabKey}>
              {menu.map((category) => {
                const selected = !search && category.slug === current.slug;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    role="tab"
                    data-slug={category.slug}
                    data-tone={category.tone}
                    className={styles.tab}
                    aria-selected={selected}
                    aria-controls="menu-panel"
                    tabIndex={selected || (search && category === menu[0]) ? 0 : -1}
                    onClick={() => select(category.slug)}
                  >
                    {category.image && <Image className={styles.tabImage} src={category.image} alt="" width={40} height={40} sizes="40px" />}
                    <span>{category.name}</span>
                    <small className={styles.tabCount}>{countItems(category)}</small>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className={cx("container", styles.body)}>
          {search ? (
            <div id="menu-panel" role="region" aria-live="polite" aria-label="Résultats de recherche">
              <p className={styles.resultsCount}>
                {resultCount ? (
                  <>
                    <strong className={styles.resultsStrong}>{resultCount}</strong> résultat{resultCount > 1 ? "s" : ""} pour « {search} »
                  </>
                ) : (
                  <>Aucun plat ne correspond à « {search} ».</>
                )}
              </p>
              {results.map((category) => (
                <div key={category.slug} className={styles.resultsCategory} data-tone={category.tone}>
                  <button type="button" className={styles.resultsHead} onClick={() => select(category.slug)}>
                    {category.name} <span aria-hidden="true">→</span>
                  </button>
                  {category.sections.map((section) => (
                    <DishGroup key={section.slug} section={section} idPrefix={`r-${category.slug}`} category={category} compact />
                  ))}
                </div>
              ))}
              {!resultCount && (
                <button type="button" className={buttonClass({ className: styles.resultsReset })} onClick={() => setQuery("")}>
                  Voir toute la carte
                </button>
              )}
            </div>
          ) : (
            <>
              <CategoryPanel key={current.slug} category={current} position={index} total={menu.length} />
              <nav className={styles.pager} aria-label="Univers précédent et suivant">
                {prev ? (
                  <button type="button" className={styles.pagerButton} onClick={() => select(prev.slug)}>
                    <small className={styles.pagerLabel}>← Précédent</small>
                    {prev.name}
                  </button>
                ) : (
                  <span />
                )}
                {next && (
                  <button type="button" className={cx(styles.pagerButton, styles.pagerNext)} onClick={() => select(next.slug)}>
                    <small className={styles.pagerLabel}>Suivant →</small>
                    {next.name}
                  </button>
                )}
              </nav>
            </>
          )}

          <p className={styles.footnote}>
            Merci de nous signaler toute allergie ou régime particulier. Prix en dirhams, service compris. Photos non contractuelles.
          </p>
        </div>
        <DishSheet opened={opened} onClose={() => setOpened(null)} whatsapp={whatsapp} />
      </div>
    </OpenDish.Provider>
  );
}
