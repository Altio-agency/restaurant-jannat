import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { db } from "../src/db.ts";
import { app, createUser, signIn } from "./helpers.ts";

describe("menu editing", () => {
  it("creates, edits, hides and deletes a category with its dishes", async () => {
    const staff = await signIn(await createUser("STAFF"));

    const created = await staff.send("post", "/api/admin/categories").send({ name: "Glaces & Sorbets", tone: "mint", extra: "dropped" });
    expect(created.status).toBe(201);
    expect(created.body.id).toBe("glaces-et-sorbets");
    expect(created.body).not.toHaveProperty("extra");

    const sections = (await db.section.findMany({ where: { categoryId: "glaces-et-sorbets" } })).map((section) => section.id);
    const dish = await staff
      .send("post", `/api/admin/sections/${sections[0]}/items`)
      .send({ number: "900", name: "Sorbet citron", priceCents: 2550, lines: ["2 boules"] });
    expect(dish.status).toBe(201);

    // Public menu: price in dirhams, sold-out flag passed through.
    await staff.send("patch", `/api/admin/items/${dish.body.id}`).send({ available: false });
    let menu = (await request(app).get("/api/public/menu")).body as {
      id: string;
      sections: { items: { name: string; price: number; available: boolean }[] }[];
    }[];
    const item = menu.find((category) => category.id === "glaces-et-sorbets")!.sections[0].items[0];
    expect(item).toMatchObject({ name: "Sorbet citron", price: 25.5, available: false });

    // Hidden categories disappear from the public menu but stay in the admin.
    await staff.send("patch", "/api/admin/categories/glaces-et-sorbets").send({ hidden: true });
    menu = (await request(app).get("/api/public/menu")).body;
    expect(menu.some((category) => category.id === "glaces-et-sorbets")).toBe(false);
    expect(((await staff.get("/api/admin/menu")).body as { id: string }[]).some((category) => category.id === "glaces-et-sorbets")).toBe(true);

    const audit = await db.auditLog.findMany({ where: { entity: "item", entityId: dish.body.id } });
    expect(audit.map((entry) => entry.action)).toEqual(expect.arrayContaining(["create", "update"]));

    expect((await staff.send("delete", "/api/admin/categories/glaces-et-sorbets")).status).toBe(200);
    expect(await db.item.count({ where: { id: dish.body.id } })).toBe(0);
  });

  it("refuses bad data", async () => {
    const staff = await signIn(await createUser("STAFF"));
    await staff.send("post", "/api/admin/categories").send({ name: "Bad data", tone: "sky" });
    const [section] = await db.section.findMany({ where: { categoryId: "bad-data" } });
    const add = (body: object) => staff.send("post", `/api/admin/sections/${section.id}/items`).send(body);
    expect((await add({ number: "1", name: "X", priceCents: -100 })).status).toBe(400);
    expect((await add({ number: "1", name: "X", priceCents: 12.5 })).status).toBe(400);
    expect((await add({ number: "1", name: "X", priceCents: 100, image: "javascript:alert(1)" })).status).toBe(400);
    expect((await add({ number: "1", name: "X", priceCents: 100, image: "https://evil.example/x.png" })).status).toBe(400);
    expect((await staff.send("post", "/api/admin/categories").send({ name: "Y", tone: "rouge" })).status).toBe(400);
    expect((await staff.send("patch", "/api/admin/items/does-not-exist").send({ name: "Z" })).status).toBe(404);
  });

  it("moves dishes up and down", async () => {
    const staff = await signIn(await createUser("STAFF"));
    await staff.send("post", "/api/admin/categories").send({ name: "Ordre", tone: "sky" });
    const [section] = await db.section.findMany({ where: { categoryId: "ordre" } });
    const ids: string[] = [];
    for (const name of ["A", "B", "C"])
      ids.push((await staff.send("post", `/api/admin/sections/${section.id}/items`).send({ number: name, name, priceCents: 100 })).body.id);
    await staff.send("post", `/api/admin/items/${ids[2]}/move`).send({ direction: "up" });
    const order = (await db.item.findMany({ where: { sectionId: section.id }, orderBy: { position: "asc" } })).map((item) => item.name);
    expect(order).toEqual(["A", "C", "B"]);
  });
});

describe("photo uploads", () => {
  it("re-encodes a real image to WebP widths with a random name", async () => {
    const staff = await signIn(await createUser("STAFF"));
    const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#e8287c" } })
      .png()
      .toBuffer();
    const response = await staff.send("post", "/api/admin/uploads").field("kind", "dish").attach("file", png, "photo.png");
    expect(response.status).toBe(201);
    expect(response.body.url).toMatch(/^\/uploads\/d-[0-9a-f-]{36}\.webp$/);
    const base = response.body.url.replace("/uploads/", "").replace(".webp", "");
    for (const width of [320, 640, 960]) expect(existsSync(path.join("server/test-uploads", `${base}-${width}.webp`))).toBe(true);
    const served = await request(app).get(`/uploads/${base}-320.webp`);
    expect(served.status).toBe(200);
    expect(served.headers["content-type"]).toBe("image/webp");
  });

  it("refuses a file that only pretends to be an image", async () => {
    const staff = await signIn(await createUser("STAFF"));
    const response = await staff
      .send("post", "/api/admin/uploads")
      .attach("file", Buffer.from("<script>alert(1)</script>"), { filename: "fake.jpg", contentType: "image/jpeg" });
    expect(response.status).toBe(415);
  });

  it("refuses an image that is too small", async () => {
    const staff = await signIn(await createUser("STAFF"));
    const tiny = await sharp({ create: { width: 100, height: 100, channels: 3, background: "#ffffff" } })
      .png()
      .toBuffer();
    expect((await staff.send("post", "/api/admin/uploads").attach("file", tiny, "tiny.png")).status).toBe(422);
  });
});

describe("accounts and settings (owner)", () => {
  it("creates staff with a one-time temporary password and keeps one owner", async () => {
    const ownerUser = await createUser("OWNER");
    const owner = await signIn(ownerUser);
    const created = await owner.send("post", "/api/admin/users").send({ email: `Serveur-${Date.now()}@Test.ma`, name: "Serveur" });
    expect(created.status).toBe(201);
    expect(created.body.temporaryPassword).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(created.body.user.email).toBe(created.body.user.email.toLowerCase());
    expect(created.body.user).not.toHaveProperty("passwordHash");

    expect((await owner.send("delete", `/api/admin/users/${ownerUser.id}`)).status).toBe(409);
  });

  it("saves business details and the dashboard checklist follows", async () => {
    const owner = await signIn(await createUser("OWNER"));
    const settings = {
      phone: "+212 6 48 89 95 02",
      whatsapp: "212648899502",
      email: "contact@test.ma",
      addressStreet: "12 rue de la Liberté",
      city: "Tanger",
      instagram: "https://instagram.com/espacejannat",
      facebook: "",
      hoursNote: "Ouvert 24h/24",
    };
    expect((await owner.send("put", "/api/admin/settings").send({ ...settings, instagram: "javascript:alert(1)" })).status).toBe(400);
    expect((await owner.send("put", "/api/admin/settings").send(settings)).status).toBe(200);
    expect((await request(app).get("/api/public/settings")).body.addressStreet).toBe("12 rue de la Liberté");
    const dashboard = (await owner.get("/api/admin/dashboard")).body;
    expect(dashboard.checklist.find((entry: { id: string }) => entry.id === "instagram").done).toBe(true);
    expect(dashboard.checklist.find((entry: { id: string }) => entry.id === "facebook").done).toBe(false);
  });
});
