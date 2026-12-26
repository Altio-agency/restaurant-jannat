import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { adminSecret, totpRequired } from "./config";
import type { User } from "./users";
import { findUser } from "./users";

/**
 * Sessions without a database: the cookie carries the account id, its
 * session version and an expiry, signed with ADMIN_SESSION_SECRET (HMAC).
 * Logout and password changes raise the account's sessionVersion, so every
 * older cookie stops working at once. The cookie is httpOnly, SameSite=Strict
 * and Secure in production.
 */

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-jannat_admin" : "jannat_admin";
const SESSION_HOURS = 12;

export type Scope = "setup" | "full";
export type Auth = { user: User; scope: Scope; token: string };

function secret() {
  const value = adminSecret();
  if (!value) throw new Error("ADMIN_SESSION_SECRET is not set");
  return value;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Full access once the temporary password is changed, and the phone code is on (when required). */
export const readyScope = (user: Pick<User, "mustChangePassword" | "totpEnabled">, required = totpRequired()): Scope =>
  !user.mustChangePassword && (user.totpEnabled || !required) ? "full" : "setup";

export function sessionToken(user: User) {
  const payload = Buffer.from(
    JSON.stringify({ u: user.id, v: user.sessionVersion, e: Date.now() + SESSION_HOURS * 3600_000, n: randomBytes(8).toString("base64url") }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export const sessionCookie = (token: string) => ({
  name: SESSION_COOKIE,
  value: token,
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_HOURS * 3600,
});

/** CSRF token bound to the session cookie. */
export const csrfToken = (token: string) => createHmac("sha256", secret()).update(`csrf:${token}`).digest("base64url");

/** Reads and checks the session cookie; null when missing, forged, expired, or revoked. */
export async function readSession(request: NextRequest): Promise<Auth | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(signature, sign(payload))) return null;
  let data: { u: string; v: number; e: number };
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof data.e !== "number" || data.e < Date.now()) return null;
  const user = await findUser((candidate) => candidate.id === data.u);
  if (!user || user.disabled || user.sessionVersion !== data.v) return null;
  return { user, scope: readyScope(user), token };
}

/**
 * CSRF protection for every write: same-origin request (Origin matches the
 * site's host), JSON or multipart body, and the session's CSRF token.
 */
export function checkWrite(request: NextRequest, auth: Auth | null): string | null {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return "Origine refusée.";
  const type = request.headers.get("content-type") ?? "";
  const hasBody = Number(request.headers.get("content-length") ?? 0) > 0;
  if (hasBody && !type.startsWith("application/json") && !type.startsWith("multipart/form-data")) return "Format de requête non accepté.";
  if (auth && !safeEqual(request.headers.get("x-csrf-token") ?? "", csrfToken(auth.token))) return "Jeton de sécurité invalide. Rechargez la page.";
  return null;
}
