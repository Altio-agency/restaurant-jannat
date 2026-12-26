import type { NextFunction, Request, Response } from "express";
import { env } from "../env.ts";
import { safeEqual } from "./crypto.ts";

/**
 * The website's own server (menu, settings, session check on every page):
 * it proves itself with the shared INTERNAL_API_TOKEN. Visitors never have it.
 * Note: the website does not add the visitor's address when it forwards
 * /api requests; in production nginx sets X-Forwarded-For so each visitor
 * gets their own limit (see README, Deploying).
 */
export const isInternalCall = (request: Request) => safeEqual(request.get("x-internal-token") ?? "", env.INTERNAL_API_TOKEN);

/**
 * Fixed-window rate limit per client IP, kept in memory (one API process).
 * Values follow playbook Part 9. Over the limit: 429 with Retry-After, never a 5xx.
 */
export function rateLimit({ name, limit, windowMs }: { name: string; limit: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  // Drop old windows now and then so the map cannot grow without bound.
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs);
  sweep.unref();

  return (request: Request, response: Response, next: NextFunction) => {
    if (isInternalCall(request)) return next();
    const key = request.ip ?? "unknown";
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    response.setHeader("RateLimit-Policy", `${limit};w=${Math.round(windowMs / 1000)};name="${name}"`);
    if (entry.count > limit) {
      response.setHeader("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      response.status(429).json({ error: "Trop de requêtes. Réessayez dans un moment." });
      return;
    }
    next();
  };
}

const MINUTE = 60_000;

export const limits = {
  global: () => rateLimit({ name: "global", limit: 400, windowMs: MINUTE }),
  publicRead: () => rateLimit({ name: "public", limit: 120, windowMs: MINUTE }),
  admin: () => rateLimit({ name: "admin", limit: 600, windowMs: MINUTE }),
  signIn: () => rateLimit({ name: "sign-in", limit: 20, windowMs: 15 * MINUTE }),
  uploads: () => rateLimit({ name: "uploads", limit: 30, windowMs: 10 * MINUTE }),
};
