"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import type { AdminCategory, AdminSection } from "@/lib/admin-client";
import { api } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import { useAdmin } from "../AdminShell/AdminShell";
import a from "../AdminUi/admin.module.scss";
import { bodyOf, draftOf, ItemFields, ItemRow } from "./ItemRow";
import { PhotoField } from "./PhotoField";
import styles from "./MenuEditor.module.scss";

const TONES: [string, string][] = [
  ["sky", "Bleu ciel"],
  ["peach", "Pêche"],
  ["olive", "Olive"],
  ["mint", "Menthe"],
  ["sage", "Sauge"],
  ["blush", "Rose"],
  ["lilac", "Lilas"],
  ["straw", "Paille"],
];

/** Edits the whole menu. Every change is saved through the API and visible on the site at once. */
export function MenuEditor() {
  const { csrfToken } = useAdmin();
  const [menu, setMenu] = useState<AdminCategory[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");

  const apply = useCallback((data: AdminCategory[]) => {
    setMenu(data);
    setSelected((current) => (current && data.some((category) => category.id === current) ? current : (data[0]?.id ?? null)));
  }, []);
  const showError = (caught: unknown) => setError(caught instanceof Error ? caught.message : "Chargement impossible.");
  const load = useCallback(() => api<AdminCategory[]>("/api/admin/menu").then(apply), [apply]);

  useEffect(() => {
    api<AdminCategory[]>("/api/admin/menu").then(apply).catch(showError);
  }, [apply]);

  /** Runs a write, then reloads the menu; errors are shown at the top. */
  const run = async (path: string, method: "POST" | "PATCH" | "DELETE", body?: object) => {
    setError("");
    await api(path, { method, body, csrf: csrfToken });
    await load();
  };
  const runSafely = (path: string, method: "POST" | "PATCH" | "DELETE", body?: object) =>
    run(path, method, body).catch((caught) => setError(caught instanceof Error ? caught.message : "Échec."));

  const addCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name) return;
    try {
      const created = await api<{ id: string }>("/api/admin/categories", { method: "POST", csrf: csrfToken, body: { name, tone: "blush" } });
      form.reset();
      await load();
      setSelected(created.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Échec.");
    }
  };

  const category = menu?.find((entry) => entry.id === selected);

  return (
    <>
      <header className={a.header}>
        <div>
          <h1 className={a.title}>La carte</h1>
          <p className={a.lede}>Chaque modification enregistrée apparaît immédiatement sur le site.</p>
        </div>
      </header>
      {error && (
        <p className={a.error} role="alert">
          {error}
        </p>
      )}
      {!menu && !error && <p className={a.lede}>Chargement…</p>}

      {menu && (
        <div className={styles.layout}>
          <nav className={styles.categories} aria-label="Catégories">
            <ul className={styles.categoryList}>
              {menu.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={cx(styles.categoryButton, entry.id === selected && styles.categoryButtonActive)}
                    onClick={() => setSelected(entry.id)}
                    aria-current={entry.id === selected}
                    data-tone={entry.tone}
                  >
                    <span className={styles.toneDot} aria-hidden="true" />
                    {entry.name}
                    {entry.hidden && <span className={a.badge}>masquée</span>}
                  </button>
                </li>
              ))}
            </ul>
            <form className={styles.addCategory} onSubmit={addCategory}>
              <label className={a.field}>
                <span className={a.label}>Nouvelle catégorie</span>
                <input className={a.input} name="name" maxLength={120} placeholder="ex. Glaces" />
              </label>
              <button className={cx(a.button, a.small)} type="submit">
                Ajouter
              </button>
            </form>
          </nav>

          {category && (
            <CategoryEditor
              key={category.id}
              category={category}
              first={category.position === 0}
              last={category.position === menu.length - 1}
              run={runSafely}
              runOrThrow={run}
              onDeleted={() => setSelected(null)}
            />
          )}
        </div>
      )}
    </>
  );
}

type Run = (path: string, method: "POST" | "PATCH" | "DELETE", body?: object) => Promise<unknown>;

function CategoryEditor({
  category,
  first,
  last,
  run,
  runOrThrow,
  onDeleted,
}: {
  category: AdminCategory;
  first: boolean;
  last: boolean;
  run: Run;
  runOrThrow: Run;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(category.name);
  const [tone, setTone] = useState(category.tone);
  const [image, setImage] = useState(category.image);
  const [hidden, setHidden] = useState(category.hidden);
  const dirty = name !== category.name || tone !== category.tone || image !== category.image || hidden !== category.hidden;
  const base = `/api/admin/categories/${category.id}`;

  const remove = async () => {
    if (!window.confirm(`Supprimer « ${category.name} » et tous ses plats ? Cette action est définitive.`)) return;
    await run(base, "DELETE");
    onDeleted();
  };

  const addSection = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const sectionName = String(new FormData(form).get("name") ?? "").trim();
    if (!sectionName) return;
    await run(`${base}/sections`, "POST", { name: sectionName });
    form.reset();
  };

  return (
    <div className={styles.editor} data-tone={category.tone}>
      <section className={a.card} aria-labelledby="category-title">
        <h2 className={a.cardTitle} id="category-title">
          Catégorie <span className={a.hint}>· adresse /menu/{category.id}</span>
        </h2>
        <div className={a.grid}>
          <label className={a.field}>
            <span className={a.label}>Nom</span>
            <input className={a.input} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className={a.field}>
            <span className={a.label}>Couleur</span>
            <select className={a.input} value={tone} onChange={(event) => setTone(event.target.value)}>
              {TONES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className={a.field}>
            <span className={a.label}>Photo de bannière</span>
            <PhotoField value={image} onChange={setImage} kind="photo" label={`bannière ${category.name}`} />
          </div>
          <label className={styles.available}>
            <input type="checkbox" checked={hidden} onChange={(event) => setHidden(event.target.checked)} />
            Masquer cette catégorie du site
          </label>
        </div>
        <div className={a.actions}>
          <button
            type="button"
            className={cx(a.button, dirty && a.primary)}
            disabled={!dirty}
            onClick={() => run(base, "PATCH", { name, tone, image, hidden })}
          >
            Enregistrer
          </button>
          <button type="button" className={a.button} disabled={first} onClick={() => run(`${base}/move`, "POST", { direction: "up" })}>
            ↑ Monter
          </button>
          <button type="button" className={a.button} disabled={last} onClick={() => run(`${base}/move`, "POST", { direction: "down" })}>
            ↓ Descendre
          </button>
          <button type="button" className={cx(a.button, a.danger)} onClick={remove}>
            Supprimer la catégorie
          </button>
        </div>
      </section>

      {category.sections.map((section, index) => (
        <SectionEditor
          key={section.id}
          section={section}
          first={index === 0}
          last={index === category.sections.length - 1}
          only={category.sections.length === 1}
          run={run}
          runOrThrow={runOrThrow}
        />
      ))}

      <form className={cx(a.card, styles.addSection)} onSubmit={addSection}>
        <label className={a.field}>
          <span className={a.label}>Nouvelle rubrique</span>
          <input className={a.input} name="name" maxLength={120} placeholder="ex. Les jus pressés" />
        </label>
        <button className={a.button} type="submit">
          Ajouter la rubrique
        </button>
      </form>
    </div>
  );
}

function SectionEditor({
  section,
  first,
  last,
  only,
  run,
  runOrThrow,
}: {
  section: AdminSection;
  first: boolean;
  last: boolean;
  only: boolean;
  run: Run;
  runOrThrow: Run;
}) {
  const [title, setTitle] = useState(section.name ?? "");
  const [draft, setDraft] = useState(draftOf());
  const [addError, setAddError] = useState("");
  const base = `/api/admin/sections/${section.id}`;

  const addItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { body, error } = bodyOf(draft);
    if (!body) return setAddError(error ?? "");
    try {
      await runOrThrow(`${base}/items`, "POST", body);
      setDraft(draftOf());
      setAddError("");
    } catch (caught) {
      setAddError(caught instanceof Error ? caught.message : "Échec.");
    }
  };

  return (
    <section className={a.card} aria-label={section.name ?? "Plats"}>
      <div className={styles.sectionHead}>
        <label className={cx(a.field, styles.sectionTitle)}>
          <span className={a.label}>Rubrique</span>
          <input className={a.input} value={title} placeholder="(sans titre)" onChange={(event) => setTitle(event.target.value)} />
        </label>
        <div className={a.actions}>
          <button
            type="button"
            className={cx(a.button, a.small)}
            disabled={title === (section.name ?? "")}
            onClick={() => run(base, "PATCH", { name: title.trim() || null })}
          >
            Renommer
          </button>
          <button
            type="button"
            className={cx(a.button, a.small)}
            disabled={first}
            onClick={() => run(`${base}/move`, "POST", { direction: "up" })}
            aria-label="Monter la rubrique"
          >
            ↑
          </button>
          <button
            type="button"
            className={cx(a.button, a.small)}
            disabled={last}
            onClick={() => run(`${base}/move`, "POST", { direction: "down" })}
            aria-label="Descendre la rubrique"
          >
            ↓
          </button>
          {!only && (
            <button
              type="button"
              className={cx(a.button, a.small, a.danger)}
              onClick={() =>
                window.confirm(`Supprimer la rubrique « ${section.name ?? "sans titre"} » et ses ${section.items.length} plats ?`) && run(base, "DELETE")
              }
            >
              Supprimer
            </button>
          )}
        </div>
      </div>

      <ul className={styles.items}>
        {section.items.map((item, index) => (
          <ItemRow
            key={item.id}
            item={item}
            first={index === 0}
            last={index === section.items.length - 1}
            onSave={(body) => runOrThrow(`/api/admin/items/${item.id}`, "PATCH", body).then(() => undefined)}
            onMove={(direction) => run(`/api/admin/items/${item.id}/move`, "POST", { direction })}
            onDelete={() => window.confirm(`Supprimer « ${item.number} ${item.name} » ?`) && run(`/api/admin/items/${item.id}`, "DELETE")}
          />
        ))}
      </ul>

      <form className={styles.addItem} onSubmit={addItem}>
        <h3 className={a.label}>Ajouter un plat</h3>
        <ItemFields draft={draft} setDraft={setDraft} idPrefix={`new-${section.id}`} />
        <div className={a.actions}>
          <button className={cx(a.button, a.primary, a.small)} type="submit">
            Ajouter le plat
          </button>
        </div>
        {addError && (
          <p className={a.error} role="alert">
            {addError}
          </p>
        )}
      </form>
    </section>
  );
}
