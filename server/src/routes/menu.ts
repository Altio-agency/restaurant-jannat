import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { audit } from "../lib/audit.ts";
import { handler, HttpError, idParam, parse } from "../lib/http.ts";
import { adminMenu, move, slugify, TONES, uniqueId } from "../lib/menu.ts";

// Images must be files on this site (the website's security policy allows nothing else).
const imagePath = z
  .string()
  .max(300)
  .regex(/^\/(?!\/)[\w./-]+$/, "chemin d'image invalide")
  .nullable();
const name = z.string().trim().min(1).max(120);
const direction = z.object({ direction: z.enum(["up", "down"]) });
const priceCents = z.number().int().min(0).max(10_000_000);
const lines = z.array(z.string().trim().max(200)).max(10);

export const menuRouter = Router();

menuRouter.get(
  "/menu",
  handler(async (_request, response) => {
    response.json(await adminMenu());
  }),
);

// ---------------------------------------------------------------- Categories

menuRouter.post(
  "/categories",
  handler(async (request, response) => {
    const body = parse(z.object({ name, tone: z.enum(TONES), image: imagePath.optional() }), request.body);
    const id = await uniqueId(slugify(body.name), async (candidate) => Boolean(await db.category.findUnique({ where: { id: candidate } })));
    const position = await db.category.count();
    const category = await db.category.create({
      data: {
        id,
        name: body.name,
        tone: body.tone,
        image: body.image ?? null,
        position,
        sections: {
          create: { id: await uniqueId(`${id}-plats`, async (c) => Boolean(await db.section.findUnique({ where: { id: c } }))), name: null, position: 0 },
        },
      },
    });
    await audit(request, "create", "category", id, body.name);
    response.status(201).json(category);
  }),
);

menuRouter.patch(
  "/categories/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const body = parse(
      z.object({ name: name.optional(), tone: z.enum(TONES).optional(), image: imagePath.optional(), hidden: z.boolean().optional() }),
      request.body,
    );
    const exists = await db.category.findUnique({ where: { id } });
    if (!exists) throw new HttpError(404, "Catégorie introuvable.");
    const category = await db.category.update({ where: { id }, data: body });
    await audit(request, "update", "category", id, Object.keys(body).join(", "));
    response.json(category);
  }),
);

menuRouter.post(
  "/categories/:id/move",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const { direction: dir } = parse(direction, request.body);
    await move(await db.category.findMany(), id, dir, (entryId, position) => db.category.update({ where: { id: entryId }, data: { position } }));
    await audit(request, "move", "category", id, dir);
    response.json({ ok: true });
  }),
);

menuRouter.delete(
  "/categories/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const category = await db.category.findUnique({ where: { id } });
    if (!category) throw new HttpError(404, "Catégorie introuvable.");
    await db.category.delete({ where: { id } });
    await audit(request, "delete", "category", id, category.name);
    response.json({ ok: true });
  }),
);

// ---------------------------------------------------------------- Sections (rubriques)

menuRouter.post(
  "/categories/:id/sections",
  handler(async (request, response) => {
    const { id: categoryId } = parse(idParam, request.params);
    const body = parse(z.object({ name }), request.body);
    if (!(await db.category.findUnique({ where: { id: categoryId } }))) throw new HttpError(404, "Catégorie introuvable.");
    const id = await uniqueId(`${categoryId}-${slugify(body.name)}`, async (candidate) => Boolean(await db.section.findUnique({ where: { id: candidate } })));
    const position = await db.section.count({ where: { categoryId } });
    const section = await db.section.create({ data: { id, categoryId, name: body.name, position } });
    await audit(request, "create", "section", id, body.name);
    response.status(201).json(section);
  }),
);

menuRouter.patch(
  "/sections/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const body = parse(z.object({ name: name.nullable() }), request.body);
    if (!(await db.section.findUnique({ where: { id } }))) throw new HttpError(404, "Rubrique introuvable.");
    const section = await db.section.update({ where: { id }, data: { name: body.name } });
    await audit(request, "update", "section", id, body.name ?? "(sans titre)");
    response.json(section);
  }),
);

menuRouter.post(
  "/sections/:id/move",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const { direction: dir } = parse(direction, request.body);
    const section = await db.section.findUnique({ where: { id } });
    if (!section) throw new HttpError(404, "Rubrique introuvable.");
    await move(await db.section.findMany({ where: { categoryId: section.categoryId } }), id, dir, (entryId, position) =>
      db.section.update({ where: { id: entryId }, data: { position } }),
    );
    await audit(request, "move", "section", id, dir);
    response.json({ ok: true });
  }),
);

menuRouter.delete(
  "/sections/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const section = await db.section.findUnique({ where: { id } });
    if (!section) throw new HttpError(404, "Rubrique introuvable.");
    if ((await db.section.count({ where: { categoryId: section.categoryId } })) <= 1) throw new HttpError(409, "Une catégorie garde au moins une rubrique.");
    await db.section.delete({ where: { id } });
    await audit(request, "delete", "section", id, section.name ?? "(sans titre)");
    response.json({ ok: true });
  }),
);

// ---------------------------------------------------------------- Items (plats)

const itemFields = z.object({
  number: z.string().trim().min(1).max(10),
  name,
  priceCents,
  lines: lines.default([]),
  image: imagePath.default(null),
  available: z.boolean().default(true),
});

menuRouter.post(
  "/sections/:id/items",
  handler(async (request, response) => {
    const { id: sectionId } = parse(idParam, request.params);
    const body = parse(itemFields, request.body);
    if (!(await db.section.findUnique({ where: { id: sectionId } }))) throw new HttpError(404, "Rubrique introuvable.");
    const position = await db.item.count({ where: { sectionId } });
    const item = await db.item.create({ data: { ...body, lines: JSON.stringify(body.lines), sectionId, position } });
    await audit(request, "create", "item", item.id, `${body.number} ${body.name}`);
    response.status(201).json({ ...item, lines: body.lines });
  }),
);

menuRouter.patch(
  "/items/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const body = parse(itemFields.partial(), request.body);
    const before = await db.item.findUnique({ where: { id } });
    if (!before) throw new HttpError(404, "Plat introuvable.");
    const { lines: newLines, ...rest } = body;
    const item = await db.item.update({ where: { id }, data: { ...rest, ...(newLines ? { lines: JSON.stringify(newLines) } : {}) } });
    const changes =
      body.priceCents !== undefined && body.priceCents !== before.priceCents
        ? `prix ${before.priceCents / 100} → ${body.priceCents / 100} dh`
        : Object.keys(body).join(", ");
    await audit(request, "update", "item", id, `${item.number} ${item.name} : ${changes}`);
    response.json({ ...item, lines: newLines ?? JSON.parse(item.lines) });
  }),
);

menuRouter.post(
  "/items/:id/move",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const { direction: dir } = parse(direction, request.body);
    const item = await db.item.findUnique({ where: { id } });
    if (!item) throw new HttpError(404, "Plat introuvable.");
    await move(await db.item.findMany({ where: { sectionId: item.sectionId } }), id, dir, (entryId, position) =>
      db.item.update({ where: { id: entryId }, data: { position } }),
    );
    response.json({ ok: true });
  }),
);

menuRouter.delete(
  "/items/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const item = await db.item.findUnique({ where: { id } });
    if (!item) throw new HttpError(404, "Plat introuvable.");
    await db.item.delete({ where: { id } });
    await audit(request, "delete", "item", id, `${item.number} ${item.name}`);
    response.json({ ok: true });
  }),
);
