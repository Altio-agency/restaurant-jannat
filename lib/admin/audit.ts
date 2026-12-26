import { randomUUID } from "node:crypto";
import { readJson, updateJson } from "./store.ts";

export type AuditEntry = {
  id: string;
  userId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  /** Short summary; never passwords, tokens or request bodies. */
  detail: string;
  createdAt: string;
  user: { name: string; email: string } | null;
};

const KEY = "admin-audit.json";
const KEEP = 500;

export async function audit(actor: { id: string; name: string; email: string } | null, action: string, entity: string, entityId?: string | null, detail = "") {
  const entry: AuditEntry = {
    id: randomUUID(),
    userId: actor?.id ?? null,
    action,
    entity,
    entityId: entityId ?? null,
    detail: detail.slice(0, 300),
    createdAt: new Date().toISOString(),
    user: actor ? { name: actor.name, email: actor.email } : null,
  };
  await updateJson<AuditEntry[], void>(KEY, () => [], (entries) => {
    entries.unshift(entry);
    entries.splice(KEEP);
  });
}

export const readAudit = (limit: number) => readJson<AuditEntry[]>(KEY, () => []).then((entries) => entries.slice(0, limit));
