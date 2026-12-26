import path from "node:path";
import { z } from "zod";

// Every variable is listed in server/.env.example. Checked once at startup:
// a bad value stops the server with a clear message instead of failing later.
try {
  // Tests set their own values; they must never pick up a developer's local file.
  if (process.env.NODE_ENV !== "test") process.loadEnvFile("server/.env");
} catch {
  // No file: the variables come from the real environment (production, CI).
}

const WEAK = ["change-me", "changeme", "secret", "password"];
const strongSecret = (name: string, min: number) =>
  z
    .string({ error: `${name} is required` })
    .min(min, `${name} must be at least ${min} characters`)
    .refine((value) => !WEAK.some((weak) => value.toLowerCase().includes(weak)), `${name} looks like a placeholder; generate a random one`);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().default("file:./server/dev.db"),
  /// Signs CSRF tokens. 32+ random characters.
  SESSION_SECRET: strongSecret("SESSION_SECRET", 32),
  /// Shared with the website: its server-side reads (menu, settings, session check) send it and are not rate limited.
  INTERNAL_API_TOKEN: strongSecret("INTERNAL_API_TOKEN", 32),
  /// Salt for hashing client IPs in the audit trail. 16+ random characters.
  IP_HASH_SALT: strongSecret("IP_HASH_SALT", 16),
  /// Origins allowed to send write requests (the public site), comma separated.
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
  /// Number of reverse proxies in front of the API (nginx, Cloudflare…), so the real client IP is used for rate limits.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  /// "false" lets accounts sign in without the phone code (temporary exception, see docs/decisions.md).
  TOTP_REQUIRED: z.enum(["true", "false"]).default("true"),
  /// Where uploaded photos are written (served by the API at /uploads).
  UPLOAD_DIR: z.string().default("server/uploads"),
});

function load() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid API configuration (see server/.env.example):\n${problems}`);
  }
  const env = parsed.data;
  return {
    ...env,
    isProduction: env.NODE_ENV === "production",
    totpRequired: env.TOTP_REQUIRED === "true",
    allowedOrigins: env.ALLOWED_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    uploadDir: path.resolve(env.UPLOAD_DIR),
    databaseFile: env.DATABASE_URL.replace(/^file:/, ""),
  };
}

export const env = load();
