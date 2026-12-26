import type { NextFunction, Request, Response } from "express";
import { db } from "../db.ts";
import { env } from "../env.ts";
import { csrfToken, newToken, safeEqual, sha256 } from "../lib/crypto.ts";

/** Full access once the temporary password is changed, and the phone code is on (when required). */
export const readyScope = (user: { mustChangePassword: boolean; totpEnabled: boolean }, totpRequired = env.totpRequired): "setup" | "full" =>
  !user.mustChangePassword && (user.totpEnabled || !totpRequired) ? "full" : "setup";

export const SESSION_COOKIE = env.isProduction ? "__Host-jannat_session" : "jannat_session";
const SESSION_HOURS = 12;
const IDLE_MINUTES = 120;

export type Role = "OWNER" | "STAFF";
type AuthUser = { id: string; email: string; name: string; role: Role; totpEnabled: boolean; mustChangePassword: boolean };

declare module "express-serve-static-core" {
  interface Request {
    auth?: { sessionId: string; scope: "setup" | "full"; user: AuthUser };
  }
}

export const cookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: "strict" as const,
  path: "/",
};

/** Creates a session row (only the token hash is stored) and sets the cookie. */
export async function startSession(response: Response, userId: string, scope: "setup" | "full", ipHash: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  const session = await db.session.create({ data: { tokenHash: sha256(token), userId, scope, ipHash, expiresAt } });
  response.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });
  return session;
}

/** Reads the session cookie and attaches request.auth when it is valid. Never rejects on its own. */
export async function loadSession(request: Request, _response: Response, next: NextFunction) {
  try {
    const token = request.cookies?.[SESSION_COOKIE];
    if (typeof token === "string" && token.length > 20) {
      const session = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
      const now = Date.now();
      const idle = session && now - session.lastSeenAt.getTime() > IDLE_MINUTES * 60_000;
      if (session && session.expiresAt.getTime() > now && !idle && !session.user.disabled) {
        const { user } = session;
        // A setup session moves to full as soon as the account is ready (e.g. after the rules change).
        let scope: "setup" | "full" = session.scope === "full" ? "full" : "setup";
        if (scope === "setup" && readyScope(user) === "full") {
          await db.session.update({ where: { id: session.id }, data: { scope: "full" } });
          scope = "full";
        }
        request.auth = {
          sessionId: session.id,
          scope,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role === "OWNER" ? "OWNER" : "STAFF",
            totpEnabled: user.totpEnabled,
            mustChangePassword: user.mustChangePassword,
          },
        };
        // Sliding idle timeout, written at most once a minute.
        if (now - session.lastSeenAt.getTime() > 60_000) await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } });
      } else if (session) {
        await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
      }
    }
    next();
  } catch (error) {
    next(error);
  }
}

/** Guards a route: signed in, the right scope, and (optionally) the owner role. */
export function requireUser({ role, allowSetup = false }: { role?: Role; allowSetup?: boolean } = {}) {
  return (request: Request, response: Response, next: NextFunction) => {
    const auth = request.auth;
    if (!auth) return void response.status(401).json({ error: "Connexion requise." });
    if (auth.scope !== "full" && !allowSetup) return void response.status(403).json({ error: "Terminez d'abord la configuration du compte.", setup: true });
    if (role === "OWNER" && auth.user.role !== "OWNER") return void response.status(403).json({ error: "Réservé au propriétaire." });
    next();
  };
}

const WRITE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF protection for every write: the Origin must be on the allowlist, the
 * body must be JSON or multipart, and signed-in requests must carry the
 * session's CSRF token in the X-CSRF-Token header.
 */
export function csrf(request: Request, response: Response, next: NextFunction) {
  if (!WRITE.has(request.method)) return next();

  const origin = request.get("origin");
  if (!origin || !env.allowedOrigins.includes(origin)) return void response.status(403).json({ error: "Origine refusée." });

  const type = request.get("content-type") ?? "";
  const hasBody = Number(request.get("content-length") ?? 0) > 0;
  if (hasBody && !type.startsWith("application/json") && !type.startsWith("multipart/form-data")) {
    return void response.status(415).json({ error: "Format de requête non accepté." });
  }

  if (request.auth) {
    const sent = request.get("x-csrf-token") ?? "";
    if (!safeEqual(sent, csrfToken(request.auth.sessionId))) return void response.status(403).json({ error: "Jeton de sécurité invalide. Rechargez la page." });
  }
  next();
}
