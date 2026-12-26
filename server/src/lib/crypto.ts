import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../env.ts";

/** Random session token for the cookie. Only its hash is stored. */
export const newToken = () => randomBytes(32).toString("base64url");

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** CSRF token bound to one session: HMAC of the session id. */
export const csrfToken = (sessionId: string) => createHmac("sha256", env.SESSION_SECRET).update(`csrf:${sessionId}`).digest("base64url");

export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** IPs are never stored as-is (privacy): salted hash, enough to spot repeats in the audit trail. */
export const hashIp = (ip: string | undefined) => sha256(`${env.IP_HASH_SALT}:${ip ?? "unknown"}`).slice(0, 16);
