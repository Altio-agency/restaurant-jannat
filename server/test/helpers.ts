import request from "supertest";
import { createApp } from "../src/app.ts";
import { db } from "../src/db.ts";
import { hashPassword } from "../src/lib/password.ts";
import { currentStep, newTotpSecret, totpCode } from "../src/lib/totp.ts";

export const ORIGIN = "http://localhost:3000";
export const app = createApp();
export const PASSWORD = "un-mot-de-passe-solide-42";

let counter = 0;
/** Each call gets a different client IP, so rate limits from one test do not leak into another. */
export const freshIp = () => `10.0.${Math.floor(++counter / 250)}.${counter % 250}`;

/** Creates a ready account: password set, two-step on. */
export async function createUser(role: "OWNER" | "STAFF" = "STAFF", overrides: Partial<{ totpEnabled: boolean; mustChangePassword: boolean }> = {}) {
  const secret = newTotpSecret();
  const email = `${role.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.ma`;
  const user = await db.user.create({
    data: {
      email,
      name: role,
      role,
      passwordHash: await hashPassword(PASSWORD),
      totpSecret: secret,
      totpEnabled: true,
      mustChangePassword: false,
      ...overrides,
    },
  });
  return { ...user, secret };
}

export const codeFor = (secret: string, offset = 0) => totpCode(secret, currentStep() + offset);

/** Logs in and returns an agent with the session cookie and CSRF token ready to use. */
export async function signIn(user: { id: string; email: string; secret: string }, ip = freshIp()) {
  await db.user.update({ where: { id: user.id }, data: { totpLastStep: 0 } });
  const agent = request.agent(app);
  const response = await agent
    .post("/api/auth/login")
    .set("Origin", ORIGIN)
    .set("X-Forwarded-For", ip)
    .send({ email: user.email, password: PASSWORD, code: codeFor(user.secret) });
  if (response.status !== 200) throw new Error(`sign-in failed: ${response.status} ${JSON.stringify(response.body)}`);
  const csrf: string = response.body.csrfToken;
  const send = (method: "post" | "put" | "patch" | "delete", url: string) =>
    agent[method](url).set("Origin", ORIGIN).set("X-CSRF-Token", csrf).set("X-Forwarded-For", ip);
  return { agent, csrf, ip, send, get: (url: string) => agent.get(url).set("X-Forwarded-For", ip) };
}
