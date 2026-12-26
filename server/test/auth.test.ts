import request from "supertest";
import { describe, expect, it } from "vitest";
import { db } from "../src/db.ts";
import { hashPassword } from "../src/lib/password.ts";
import { verifyTotp } from "../src/lib/totp.ts";
import { app, codeFor, createUser, freshIp, ORIGIN, PASSWORD, signIn } from "./helpers.ts";

const login = (body: object, ip = freshIp()) => request(app).post("/api/auth/login").set("Origin", ORIGIN).set("X-Forwarded-For", ip).send(body);

describe("login", () => {
  it("gives the same answer for an unknown email and a wrong password", async () => {
    const user = await createUser();
    const unknown = await login({ email: "nobody@test.ma", password: PASSWORD });
    const wrong = await login({ email: user.email, password: "wrong-password" });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it("asks for the two-step code only after a correct password, then signs in", async () => {
    const user = await createUser();
    const noCode = await login({ email: user.email, password: PASSWORD });
    expect(noCode.status).toBe(401);
    expect(noCode.body.totpRequired).toBe(true);

    const ok = await login({ email: user.email, password: PASSWORD, code: codeFor(user.secret) });
    expect(ok.status).toBe(200);
    expect(ok.body.scope).toBe("full");
    const cookie = ok.headers["set-cookie"][0];
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    const stored = await db.session.findFirst({ where: { userId: user.id } });
    expect(cookie).not.toContain(stored!.tokenHash); // only the hash is stored
  });

  it("refuses the same two-step code twice (no replay)", async () => {
    const user = await createUser();
    const code = codeFor(user.secret);
    expect((await login({ email: user.email, password: PASSWORD, code })).status).toBe(200);
    expect((await login({ email: user.email, password: PASSWORD, code })).status).toBe(401);
  });

  it("locks the account after 5 failures, even for the right password", async () => {
    const user = await createUser();
    for (let i = 0; i < 5; i += 1) expect((await login({ email: user.email, password: "nope" })).status).toBe(401);
    const locked = await login({ email: user.email, password: PASSWORD, code: codeFor(user.secret) });
    expect(locked.status).toBe(401);
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).lockedUntil).not.toBeNull();
    expect(await db.auditLog.count({ where: { action: "lock", entityId: user.id } })).toBe(1);
  });

  it("refuses a disabled account", async () => {
    const user = await createUser();
    await db.user.update({ where: { id: user.id }, data: { disabled: true } });
    expect((await login({ email: user.email, password: PASSWORD, code: codeFor(user.secret) })).status).toBe(401);
  });
});

describe("first login (setup scope)", () => {
  it("must change the temporary password and turn on two-step before using the admin", async () => {
    const user = await db.user.create({
      data: { email: `new-${Date.now()}@test.ma`, name: "New", role: "STAFF", passwordHash: await hashPassword(PASSWORD), mustChangePassword: true },
    });
    const agent = request.agent(app);
    const ip = freshIp();
    const first = await agent.post("/api/auth/login").set("Origin", ORIGIN).set("X-Forwarded-For", ip).send({ email: user.email, password: PASSWORD });
    expect(first.body.scope).toBe("setup");
    const csrf = first.body.csrfToken;
    const write = (url: string) => agent.post(url).set("Origin", ORIGIN).set("X-CSRF-Token", csrf).set("X-Forwarded-For", ip);

    expect((await agent.get("/api/admin/menu").set("X-Forwarded-For", ip)).status).toBe(403);

    expect((await write("/api/auth/password").send({ current: PASSWORD, next: "court" })).status).toBe(400);
    const changed = await write("/api/auth/password").send({ current: PASSWORD, next: "nouveau-mot-de-passe-77" });
    expect(changed.body.scope).toBe("setup"); // two-step still missing

    const setup = await write("/api/auth/totp/setup");
    expect(setup.body.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);
    expect((await write("/api/auth/totp/confirm").send({ code: "000000" })).status).toBe(400);
    const step = verifyTotp(setup.body.secret, codeFor(setup.body.secret), 0);
    expect(step).not.toBeNull();
    const confirmed = await write("/api/auth/totp/confirm").send({ code: codeFor(setup.body.secret) });
    expect(confirmed.body.scope).toBe("full");

    expect((await agent.get("/api/admin/menu").set("X-Forwarded-For", ip)).status).toBe(200);
  });
});

describe("sessions", () => {
  it("logout ends the session on the server", async () => {
    const user = await createUser();
    const session = await signIn(user);
    expect((await session.get("/api/admin/menu")).status).toBe(200);
    expect((await session.send("post", "/api/auth/logout")).status).toBe(200);
    expect((await session.get("/api/admin/menu")).status).toBe(401);
  });

  it("a password change ends the account's other sessions", async () => {
    const user = await createUser();
    const laptop = await signIn(user);
    const phone = await signIn(user);
    const changed = await laptop.send("post", "/api/auth/password").send({ current: PASSWORD, next: "un-tout-nouveau-mot-99" });
    expect(changed.status).toBe(200);
    expect((await phone.get("/api/admin/menu")).status).toBe(401);
    expect((await laptop.get("/api/admin/menu")).status).toBe(200);
  });
});

describe("readiness rule (TOTP_REQUIRED)", () => {
  it("needs the phone code only when it is required or already on", async () => {
    const { readyScope } = await import("../src/middleware/auth.ts");
    expect(readyScope({ mustChangePassword: false, totpEnabled: false }, true)).toBe("setup");
    expect(readyScope({ mustChangePassword: false, totpEnabled: false }, false)).toBe("full");
    expect(readyScope({ mustChangePassword: true, totpEnabled: false }, false)).toBe("setup"); // the temporary password must still be changed
    expect(readyScope({ mustChangePassword: false, totpEnabled: true }, true)).toBe("full");
  });
});
