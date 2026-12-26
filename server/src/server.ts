import { createApp } from "./app.ts";
import { env } from "./env.ts";
import { logger } from "./lib/logger.ts";

const server = createApp().listen(env.API_PORT, "127.0.0.1", () => {
  logger.info(`Admin API listening on http://127.0.0.1:${env.API_PORT}`);
});

if (env.isProduction && !env.totpRequired) logger.warn("TOTP_REQUIRED=false: admin accounts can sign in without the phone code (playbook requires it).");

// Playbook resource caps: slow clients (slowloris) cannot hold connections open.
server.headersTimeout = 15_000;
server.requestTimeout = 60_000;
server.maxConnections = 500;
