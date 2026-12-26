import { Router } from "express";
import { db } from "../db.ts";
import { audit } from "../lib/audit.ts";
import { handler, parse } from "../lib/http.ts";
import { publicMenu } from "../lib/menu.ts";
import { readSettings, settingsSchema, writeSettings } from "../lib/settings.ts";
import { requireUser } from "../middleware/auth.ts";

// ---------------------------------------------------------------- Public (read only, used by the website)

export const publicRouter = Router();

publicRouter.get(
  "/menu",
  handler(async (_request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.json(await publicMenu());
  }),
);

publicRouter.get(
  "/settings",
  handler(async (_request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.json(await readSettings());
  }),
);

// ---------------------------------------------------------------- Admin: settings and dashboard

export const siteRouter = Router();

siteRouter.get(
  "/settings",
  handler(async (_request, response) => {
    response.json(await readSettings());
  }),
);

siteRouter.put(
  "/settings",
  requireUser({ role: "OWNER" }),
  handler(async (request, response) => {
    const settings = parse(settingsSchema, request.body);
    await writeSettings(settings);
    await audit(request, "update", "settings", null, "coordonnées");
    response.json(settings);
  }),
);

/** Numbers and to-dos for the dashboard's first screen. */
siteRouter.get(
  "/dashboard",
  handler(async (request, response) => {
    const [categories, hiddenCategories, items, soldOut, stockPhotos, noPhoto, settings, recent] = await Promise.all([
      db.category.count(),
      db.category.count({ where: { hidden: true } }),
      db.item.count(),
      db.item.count({ where: { available: false } }),
      db.item.count({ where: { image: { startsWith: "/images/dishes/" } } }),
      db.item.count({ where: { image: null } }),
      readSettings(),
      request.auth!.user.role === "OWNER"
        ? db.auditLog.findMany({ take: 8, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } })
        : db.auditLog.findMany({
            take: 8,
            where: { userId: request.auth!.user.id },
            orderBy: { createdAt: "desc" },
            include: { user: { select: { name: true } } },
          }),
    ]);

    const checklist = [
      { id: "instagram", label: "Lien Instagram", done: Boolean(settings.instagram), href: "/admin/reglages" },
      { id: "facebook", label: "Lien Facebook", done: Boolean(settings.facebook), href: "/admin/reglages" },
      { id: "address", label: "Adresse (rue et numéro)", done: Boolean(settings.addressStreet), href: "/admin/reglages" },
      {
        id: "photos",
        label: `Vos propres photos (${stockPhotos} plat${stockPhotos > 1 ? "s" : ""} avec une photo de démonstration)`,
        done: stockPhotos === 0,
        href: "/admin/carte",
      },
    ];

    response.json({
      counts: { categories, hiddenCategories, items, soldOut, stockPhotos, noPhoto },
      checklist,
      recent: recent.map(({ ipHash: _ip, ...entry }) => entry),
    });
  }),
);
