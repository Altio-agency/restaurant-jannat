import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { env } from "./env.ts";
import { HttpError } from "./lib/http.ts";
import { logger } from "./lib/logger.ts";
import { limits } from "./lib/rate-limit.ts";
import { csrf, loadSession, requireUser } from "./middleware/auth.ts";
import { cookies } from "./middleware/cookies.ts";
import { authRouter } from "./routes/auth.ts";
import { menuRouter } from "./routes/menu.ts";
import { publicRouter, siteRouter } from "./routes/site.ts";
import { uploadsRouter } from "./routes/uploads.ts";
import { usersRouter } from "./routes/users.ts";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // Behind nginx/Cloudflare, use the forwarded client IP, but only from the configured number of proxies.
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  // Baseline headers on every response (the API only serves JSON and uploaded images).
  app.use((_request, response, next) => {
    response.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    response.setHeader("Cross-Origin-Resource-Policy", "same-site");
    response.setHeader("X-Frame-Options", "DENY");
    if (env.isProduction) response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    next();
  });

  app.use(limits.global());
  app.get("/health", (_request, response) => void response.json({ ok: true }));

  // Uploaded photos (made by the uploads route). Read-only, cached, never listed.
  app.use("/uploads", express.static(env.uploadDir, { index: false, dotfiles: "deny", maxAge: "7d", fallthrough: false }));

  app.use(express.json({ limit: "100kb" }));
  app.use(cookies);
  app.use(loadSession);
  app.use(csrf);

  app.use("/api/public", limits.publicRead(), publicRouter);
  app.use("/api/auth", authRouter);

  const admin = express.Router();
  admin.use(limits.admin(), requireUser());
  admin.use(menuRouter);
  admin.use(uploadsRouter);
  admin.use(siteRouter);
  admin.use(requireUser({ role: "OWNER" }), usersRouter);
  app.use("/api/admin", admin);

  app.use((_request, response) => void response.status(404).json({ error: "Introuvable." }));

  // Errors: a safe message for known cases, a plain 500 otherwise. No stack traces leave the server.
  app.use((error: unknown, request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof HttpError) return void response.status(error.status).json({ error: error.message });
    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return void response.status(status).json({ error: status === 413 ? "Fichier trop lourd (40 Mo maximum)." : "Envoi de fichier invalide." });
    }
    const status = (error as { status?: number; statusCode?: number })?.status ?? (error as { statusCode?: number })?.statusCode;
    if (status === 404) return void response.status(404).json({ error: "Introuvable." });
    if (status === 400 || status === 413 || status === 415) return void response.status(status).json({ error: "Requête invalide." });
    logger.error({ err: error, path: request.path, method: request.method }, "request failed");
    response.status(500).json({ error: "Erreur du serveur." });
  });

  return app;
}
