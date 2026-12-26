import request from "supertest";
import { describe, expect, it } from "vitest";
import { app, createUser, freshIp, ORIGIN, PASSWORD, signIn } from "./helpers.ts";

// Every admin route, with the method it answers to.
const ADMIN_ROUTES: [method: "get" | "post" | "put" | "patch" | "delete", path: string][] = [
  ["get", "/api/admin/menu"],
  ["post", "/api/admin/categories"],
  ["patch", "/api/admin/categories/x"],
  ["post", "/api/admin/categories/x/move"],
  ["delete", "/api/admin/categories/x"],
  ["post", "/api/admin/categories/x/sections"],
  ["patch", "/api/admin/sections/x"],
  ["post", "/api/admin/sections/x/move"],
  ["delete", "/api/admin/sections/x"],
  ["post", "/api/admin/sections/x/items"],
  ["patch", "/api/admin/items/x"],
  ["post", "/api/admin/items/x/move"],
  ["delete", "/api/admin/items/x"],
  ["post", "/api/admin/uploads"],
  ["get", "/api/admin/settings"],
  ["put", "/api/admin/settings"],
  ["get", "/api/admin/dashboard"],
  ["get", "/api/admin/users"],
  ["post", "/api/admin/users"],
  ["patch", "/api/admin/users/x"],
  ["post", "/api/admin/users/x/reset"],
  ["delete", "/api/admin/users/x"],
  ["get", "/api/admin/audit"],
];
const OWNER_ONLY = new Set(["/api/admin/users", "/api/admin/users/x", "/api/admin/users/x/reset", "/api/admin/audit"]);

describe("access sweep", () => {
  it.each(ADMIN_ROUTES)("%s %s without a session → 401", async (method, path) => {
    const response = await request(app)[method](path).set("Origin", ORIGIN).set("X-Forwarded-For", freshIp()).send({});
    expect(response.status).toBe(401);
  });

  it("staff cannot use the owner's routes or change settings", async () => {
    const staff = await signIn(await createUser("STAFF"));
    for (const [method, path] of ADMIN_ROUTES.filter(([, path]) => OWNER_ONLY.has(path))) {
      const response = method === "get" ? await staff.get(path) : await staff.send(method, path).send({});
      expect(response.status, `${method} ${path}`).toBe(403);
    }
    expect((await staff.send("put", "/api/admin/settings").send({})).status).toBe(403);
    expect((await staff.get("/api/admin/menu")).status).toBe(200);
  });
});

describe("CSRF and request rules", () => {
  it("refuses a write without the CSRF token", async () => {
    const owner = await signIn(await createUser("OWNER"));
    const response = await owner.agent.post("/api/admin/categories").set("Origin", ORIGIN).set("X-Forwarded-For", owner.ip).send({ name: "Test", tone: "sky" });
    expect(response.status).toBe(403);
  });

  it("refuses a write from another origin, even with the token", async () => {
    const owner = await signIn(await createUser("OWNER"));
    const response = await owner.agent
      .post("/api/admin/categories")
      .set("Origin", "https://evil.example")
      .set("X-CSRF-Token", owner.csrf)
      .set("X-Forwarded-For", owner.ip)
      .send({ name: "Test", tone: "sky" });
    expect(response.status).toBe(403);
  });

  it("refuses form-encoded or text bodies", async () => {
    const owner = await signIn(await createUser("OWNER"));
    const response = await owner.send("post", "/api/admin/categories").set("Content-Type", "text/plain").send("name=Test");
    expect(response.status).toBe(415);
  });

  it("caps JSON bodies at 100 KB and never shows a stack trace", async () => {
    const owner = await signIn(await createUser("OWNER"));
    const response = await owner
      .send("put", "/api/admin/settings")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ hoursNote: "x".repeat(150_000) }));
    expect(response.status).toBe(413);
    expect(JSON.stringify(response.body)).not.toMatch(/at \w+ \(|node_modules/);
  });
});

describe("rate limits", () => {
  it("a burst of sign-ins gets 429, never a 5xx", async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 25; i += 1) {
      const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .set("X-Forwarded-For", ip)
        .send({ email: "nobody@test.ma", password: "x" });
      statuses.push(response.status);
    }
    expect(statuses.filter((status) => status >= 500)).toEqual([]);
    expect(statuses.slice(0, 20).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(20).every((status) => status === 429)).toBe(true);
  });

  it("a forged X-Forwarded-For does not dodge the limit", async () => {
    // The website (one trusted hop) appends the real client IP last; a forged first entry must be ignored.
    const real = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 22; i += 1) {
      const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .set("X-Forwarded-For", `6.6.6.${i}, ${real}`)
        .send({ email: "nobody@test.ma", password: PASSWORD });
      statuses.push(response.status);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("headers", () => {
  it("hides the framework and sends the baseline headers", async () => {
    const response = await request(app).get("/health");
    expect(response.headers["x-powered-by"]).toBeUndefined();
    expect(response.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("internal calls from the website", () => {
  it("are not rate limited with the shared token; everyone else is", async () => {
    for (let i = 0; i < 130; i += 1) {
      expect((await request(app).get("/api/public/settings").set("X-Internal-Token", "t3st-int-5a8c1e4f7b2d9a6c3e8f1b4d7a2c5e9f")).status).toBe(200);
    }
    const ip = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 125; i += 1)
      statuses.push((await request(app).get("/api/public/settings").set("X-Forwarded-For", ip).set("X-Internal-Token", "wrong")).status);
    expect(statuses.at(-1)).toBe(429);
  });
});
