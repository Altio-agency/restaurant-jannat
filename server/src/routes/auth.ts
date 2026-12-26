import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { audit } from "../lib/audit.ts";
import { csrfToken, hashIp } from "../lib/crypto.ts";
import { handler, HttpError, parse } from "../lib/http.ts";
import { dummyVerify, hashPassword, passwordProblem, verifyPassword } from "../lib/password.ts";
import { limits } from "../lib/rate-limit.ts";
import { newTotpSecret, otpauthUrl, verifyTotp } from "../lib/totp.ts";
import { env } from "../env.ts";
import { cookieOptions, readyScope, requireUser, SESSION_COOKIE, startSession } from "../middleware/auth.ts";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
// One message for every failure: it never tells whether the email exists.
const LOGIN_FAILED = "Email, mot de passe ou code incorrect. Après 5 essais, le compte est bloqué 15 minutes.";

const loginBody = z.object({
  email: z
    .email()
    .max(200)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(200),
  code: z.string().max(10).optional(),
});

export const authRouter = Router();

authRouter.post(
  "/login",
  limits.signIn(),
  handler(async (request, response) => {
    const { email, password, code } = parse(loginBody, request.body);
    const user = await db.user.findUnique({ where: { email } });

    if (!user) {
      await dummyVerify(password);
      throw new HttpError(401, LOGIN_FAILED);
    }
    if (user.disabled || (user.lockedUntil && user.lockedUntil.getTime() > Date.now())) {
      await dummyVerify(password);
      throw new HttpError(401, LOGIN_FAILED);
    }

    const fail = async () => {
      const failures = user.failedLogins + 1;
      await db.user.update({
        where: { id: user.id },
        data: failures >= MAX_FAILURES ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedLogins: failures },
      });
      if (failures >= MAX_FAILURES) await audit(request, "lock", "user", user.id, "trop d'échecs de connexion");
      throw new HttpError(401, LOGIN_FAILED);
    };

    if (!(await verifyPassword(user.passwordHash, password))) return fail();

    let totpStep = user.totpLastStep;
    if (user.totpEnabled && user.totpSecret) {
      // Correct password: now ask for the two-step code (this answer is only given after a correct password).
      if (!code) return void response.status(401).json({ error: "Entrez le code à 6 chiffres de votre application.", totpRequired: true });
      const step = verifyTotp(user.totpSecret, code, user.totpLastStep);
      if (step === null) return fail();
      totpStep = step;
    }

    await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, totpLastStep: totpStep } });
    const scope = readyScope(user);
    const session = await startSession(response, user.id, scope, hashIp(request.ip));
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
    await audit(request, "login", "user", user.id);
    response.json({ scope, csrfToken: csrfToken(session.id) });
  }),
);

authRouter.get("/me", requireUser({ allowSetup: true }), (request, response) => {
  const auth = request.auth!;
  response.json({ user: auth.user, scope: auth.scope, totpRequired: env.totpRequired, csrfToken: csrfToken(auth.sessionId) });
});

authRouter.post(
  "/logout",
  requireUser({ allowSetup: true }),
  handler(async (request, response) => {
    await db.session.delete({ where: { id: request.auth!.sessionId } }).catch(() => undefined);
    response.clearCookie(SESSION_COOKIE, cookieOptions);
    response.json({ ok: true });
  }),
);

/** Moves a setup session to full once the temporary password is changed and two-step is on. */
async function upgradeIfReady(sessionId: string, userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const scope = readyScope(user);
  await db.session.update({ where: { id: sessionId }, data: { scope } });
  return scope;
}

authRouter.post(
  "/password",
  limits.signIn(),
  requireUser({ allowSetup: true }),
  handler(async (request, response) => {
    const { current, next } = parse(z.object({ current: z.string().min(1).max(200), next: z.string().max(200) }), request.body);
    const auth = request.auth!;
    const user = await db.user.findUniqueOrThrow({ where: { id: auth.user.id } });
    if (!(await verifyPassword(user.passwordHash, current))) throw new HttpError(400, "Le mot de passe actuel est incorrect.");
    const problem = passwordProblem(next);
    if (problem) throw new HttpError(400, problem);
    if (next === current) throw new HttpError(400, "Choisissez un mot de passe différent de l'actuel.");

    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } });
    // A password change ends every other session of this account.
    await db.session.deleteMany({ where: { userId: user.id, NOT: { id: auth.sessionId } } });
    await audit(request, "password", "user", user.id);
    response.json({ scope: await upgradeIfReady(auth.sessionId, user.id) });
  }),
);

authRouter.post(
  "/totp/setup",
  requireUser({ allowSetup: true }),
  handler(async (request, response) => {
    const auth = request.auth!;
    if (auth.user.totpEnabled) throw new HttpError(409, "La validation en deux étapes est déjà active.");
    const secret = newTotpSecret();
    await db.user.update({ where: { id: auth.user.id }, data: { totpSecret: secret } });
    response.json({ secret, otpauthUrl: otpauthUrl(secret, auth.user.email) });
  }),
);

authRouter.post(
  "/totp/confirm",
  limits.signIn(),
  requireUser({ allowSetup: true }),
  handler(async (request, response) => {
    const { code } = parse(z.object({ code: z.string().max(10) }), request.body);
    const auth = request.auth!;
    const user = await db.user.findUniqueOrThrow({ where: { id: auth.user.id } });
    if (user.totpEnabled || !user.totpSecret) throw new HttpError(409, "Démarrez d'abord la configuration.");
    const step = verifyTotp(user.totpSecret, code, user.totpLastStep);
    if (step === null) throw new HttpError(400, "Code incorrect. Vérifiez l'heure de votre téléphone et réessayez.");
    await db.user.update({ where: { id: user.id }, data: { totpEnabled: true, totpLastStep: step } });
    await audit(request, "totp-on", "user", user.id);
    response.json({ scope: await upgradeIfReady(auth.sessionId, user.id) });
  }),
);
