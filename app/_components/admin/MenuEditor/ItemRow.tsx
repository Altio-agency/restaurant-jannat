"use client";

import { useState } from "react";
import type { AdminItem } from "@/lib/admin-client";
import { formatCents, parsePrice } from "@/lib/admin-client";
import { cx } from "@/lib/cx";
import a from "../AdminUi/admin.module.scss";
import { PhotoField } from "./PhotoField";
import styles from "./MenuEditor.module.scss";

export type ItemDraft = { number: string; name: string; price: string; lines: string; image: string | null; available: boolean };

export const draftOf = (item?: AdminItem): ItemDraft => ({
  number: item?.number ?? "",
  name: item?.name ?? "",
  price: item ? formatCents(item.priceCents) : "",
  lines: item?.lines.join("\n") ?? "",
  image: item?.image ?? null,
  available: item?.available ?? true,
});

/** Draft → API body; returns an error message instead when a field is wrong. */
export function bodyOf(draft: ItemDraft): { body?: object; error?: string } {
  const priceCents = parsePrice(draft.price);
  if (!draft.number.trim() || !draft.name.trim()) return { error: "Numéro et nom sont obligatoires." };
  if (priceCents === null) return { error: "Prix invalide (exemple : 25 ou 12,50)." };
  const lines = draft.lines
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return { body: { number: draft.number.trim(), name: draft.name.trim(), priceCents, lines, image: draft.image, available: draft.available } };
}

/** The editable fields of a dish, shared by the row and the "add a dish" form. */
export function ItemFields({ draft, setDraft, idPrefix }: { draft: ItemDraft; setDraft: (draft: ItemDraft) => void; idPrefix: string }) {
  const set = (patch: Partial<ItemDraft>) => setDraft({ ...draft, ...patch });
  return (
    <div className={styles.itemFields}>
      <label className={cx(a.field, styles.fieldNumber)}>
        <span className={a.label}>N°</span>
        <input className={a.input} value={draft.number} onChange={(event) => set({ number: event.target.value })} id={`${idPrefix}-number`} />
      </label>
      <label className={cx(a.field, styles.fieldName)}>
        <span className={a.label}>Nom</span>
        <input className={a.input} value={draft.name} onChange={(event) => set({ name: event.target.value })} />
      </label>
      <label className={cx(a.field, styles.fieldPrice)}>
        <span className={a.label}>Prix (dh)</span>
        <input className={a.input} value={draft.price} inputMode="decimal" onChange={(event) => set({ price: event.target.value })} />
      </label>
      <label className={cx(a.field, styles.fieldLines)}>
        <span className={a.label}>Description</span>
        <textarea
          className={cx(a.input, styles.lines)}
          value={draft.lines}
          rows={2}
          placeholder="Une ligne par détail"
          onChange={(event) => set({ lines: event.target.value })}
        />
      </label>
      <label className={styles.available}>
        <input type="checkbox" checked={draft.available} onChange={(event) => set({ available: event.target.checked })} />
        Disponible
      </label>
      <PhotoField value={draft.image} onChange={(image) => set({ image })} kind="dish" label={draft.name || "plat"} />
    </div>
  );
}

type RowProps = {
  item: AdminItem;
  first: boolean;
  last: boolean;
  onSave: (body: object) => Promise<void>;
  onMove: (direction: "up" | "down") => void;
  onDelete: () => void;
};

export function ItemRow({ item, first, last, onSave, onMove, onDelete }: RowProps) {
  const [draft, setDraft] = useState(() => draftOf(item));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(item));

  const save = async () => {
    const { body, error: problem } = bodyOf(draft);
    if (!body) return setError(problem ?? "");
    setError("");
    try {
      await onSave(body);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Échec.");
    }
  };

  return (
    <li className={cx(styles.itemRow, !item.available && styles.itemSoldOut)}>
      <ItemFields draft={draft} setDraft={setDraft} idPrefix={`item-${item.id}`} />
      <div className={styles.itemActions}>
        <button type="button" className={cx(a.button, a.small, dirty && a.primary)} onClick={save} disabled={!dirty}>
          {saved ? "Enregistré ✓" : "Enregistrer"}
        </button>
        <button type="button" className={cx(a.button, a.small)} onClick={() => onMove("up")} disabled={first} aria-label={`Monter ${item.name}`}>
          ↑
        </button>
        <button type="button" className={cx(a.button, a.small)} onClick={() => onMove("down")} disabled={last} aria-label={`Descendre ${item.name}`}>
          ↓
        </button>
        <button type="button" className={cx(a.button, a.small, a.danger)} onClick={onDelete}>
          Supprimer
        </button>
      </div>
      {error && (
        <p className={a.error} role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
