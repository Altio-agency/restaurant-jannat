import { NextResponse } from "next/server";
import { z } from "zod";

/** An error with a safe French message for the dashboard. Anything else becomes a plain 500. */
export class HttpError extends Error {
  readonly status: number;
  readonly extra: Record<string, unknown>;

  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** Validates with zod; unknown fields are dropped (no mass assignment). */
export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new HttpError(400, `Donnée invalide : ${first.path.join(".") || "requête"} — ${first.message}`);
  }
  return result.data;
}

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

const LIMIT = 100 * 1024;

/** Request body as JSON, capped at 100 KB. */
export async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > LIMIT) throw new HttpError(413, "Requête trop lourde.");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Requête invalide.");
  }
}

/**
 * Fixed-window rate limit per client IP, in memory. On Vercel each server
 * instance keeps its own count, so this is a brake, not a wall; account
 * lockout (5 failures → 15 minutes, stored with the account) is the real guard.
 */
const windows = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(request: Request, name: string, limit: number, windowMs: number) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const key = `${name}:${ip}`;
  const now = Date.now();
  let entry = windows.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    windows.set(key, entry);
  }
  entry.count += 1;
  if (windows.size > 5000) for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
  if (entry.count > limit) throw new HttpError(429, "Trop de tentatives. Réessayez dans un moment.");
}
