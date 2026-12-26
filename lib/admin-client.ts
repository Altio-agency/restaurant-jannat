"use client";

/** Error from the admin API, with its HTTP status and French message. */
export class ApiError extends Error {
  readonly status: number;
  readonly data: Record<string, unknown>;

  constructor(status: number, message: string, data: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; form?: FormData; csrf?: string };

/** Calls the admin API (same origin, forwarded to the API process). Sends the CSRF token on every write. */
export async function api<T = unknown>(path: string, { method = "GET", body, form, csrf }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (csrf) headers["X-CSRF-Token"] = csrf;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(path, {
    method,
    headers,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    // No JSON error from the API: usually the API process is not running (`npm run api:dev`).
    const fallback = response.status >= 500 ? "Le serveur d'administration ne répond pas. Vérifiez qu'il est démarré (npm run api:dev)." : "Erreur inattendue.";
    throw new ApiError(response.status, typeof data.error === "string" ? data.error : fallback, data);
  }
  return data as T;
}

export type AdminUser = { id: string; email: string; name: string; role: "OWNER" | "STAFF"; totpEnabled: boolean; mustChangePassword: boolean };
export type Me = { user: AdminUser; scope: "setup" | "full"; totpRequired: boolean; csrfToken: string };

export type AdminItem = {
  id: string;
  number: string;
  name: string;
  priceCents: number;
  lines: string[];
  image: string | null;
  available: boolean;
  position: number;
};
export type AdminSection = { id: string; name: string | null; position: number; items: AdminItem[] };
export type AdminCategory = { id: string; name: string; tone: string; image: string | null; hidden: boolean; position: number; sections: AdminSection[] };

/** "25,50" or "25.5" → 2550 centimes; null when not a valid price. */
export function parsePrice(text: string): number | null {
  const value = Number(text.replace(",", ".").trim());
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : null;
}

export const formatCents = (cents: number) => (cents / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
