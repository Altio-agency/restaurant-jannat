import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import sharp, { type Metadata } from "sharp";
import { z } from "zod";
import { dummyVerify, hashPassword, passwordProblem, temporaryPassword, verifyPassword } from "@/server/src/lib/password";
import { newTotpSecret, otpauthUrl, verifyTotp } from "@/server/src/lib/totp";
import { UPLOAD_WIDTHS } from "../image-sets";
import { DEFAULT_SETTINGS, settingsSchema } from "../settings-schema";
import { audit, readAudit } from "./audit";
import { totpRequired } from "./config";
import { HttpError, json, parse, rateLimit, readBody } from "./http";
import { adminView, move, refreshSite, slugify, uniqueId, updateMenu } from "./menu-admin";
import { type Auth, csrfToken, readyScope, sessionCookie, sessionToken } from "./session";
import { readJson, updateJson, writeFileBytes } from "./store";
import { listUsers, newUser, publicUser, updateUsers } from "./users";
import { readMenu } from "../menu-store";

export type Context = { request: NextRequest; params: Record<string, string>; auth: Auth | null };
type Access = "public" | "setup" | "full" | "owner";
type Route = { method: string; path: string; access: Access; handle: (context: Context) => Promise<Response> };

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
// One message for every failure: it never tells whether the email exists.
const LOGIN_FAILED = "Email, mot de passe ou code incorrect. Après 5 essais, le compte est bloqué 15 minutes.";

const TONES = ["sky", "peach", "olive", "mint", "sage", "blush", "lilac", "straw"] as const;
// Images must be files on this site (the security policy allows nothing else).
const imagePath = z
  .string()
  .max(300)
  .regex(/^\/(?!\/)[\w./-]+$/, "chemin d'image invalide")
  .nullable();
const name = z.string().trim().min(1).max(120);
const direction = z.object({ direction: z.enum(["up", "down"]) });
const itemFields = z.object({
  number: z.string().trim().min(1).max(10),
  name,
  priceCents: z.number().int().min(0).max(10_000_000),
  lines: z.array(z.string().trim().max(200)).max(10).default([]),
  image: imagePath.default(null),
  available: z.boolean().default(true),
});

const me = (auth: Auth) => ({
  user: { id: auth.user.id, email: auth.user.email, name: auth.user.name, role: auth.user.role, totpEnabled: auth.user.totpEnabled, mustChangePassword: auth.user.mustChangePassword },
  scope: auth.scope,
  totpRequired: totpRequired(),
  csrfToken: csrfToken(auth.token),
});

/** Sets the session cookie on a response (after login or a password change). */
function setSessionCookie(response: Response, token: string) {
  const cookie = sessionCookie(token);
  response.headers.set("Set-Cookie", `${cookie.name}=${cookie.value}; Path=/; Max-Age=${cookie.maxAge}; HttpOnly; SameSite=Strict${cookie.secure ? "; Secure" : ""}`);
  return response;
}

const findCategory = (menu: Awaited<ReturnType<typeof readMenu>>, id: string) => {
  const category = menu.find((entry) => entry.id === id);
  if (!category) throw new HttpError(404, "Catégorie introuvable.");
  return category;
};
const findSection = (menu: Awaited<ReturnType<typeof readMenu>>, id: string) => {
  for (const category of menu) {
    const section = category.sections.find((entry) => entry.id === id);
    if (section) return { category, section };
  }
  throw new HttpError(404, "Rubrique introuvable.");
};
const findItem = (menu: Awaited<ReturnType<typeof readMenu>>, id: string) => {
  for (const category of menu)
    for (const section of category.sections) {
      const item = section.items.find((entry) => entry.id === id);
      if (item) return { section, item };
    }
  throw new HttpError(404, "Plat introuvable.");
};
const allSectionIds = (menu: Awaited<ReturnType<typeof readMenu>>) => new Set(menu.flatMap((category) => category.sections.map((section) => section.id)));

export const routes: Route[] = [
  // ---------------------------------------------------------------- Sign-in
  {
    method: "POST",
    path: "auth/login",
    access: "public",
    async handle({ request }) {
      rateLimit(request, "sign-in", 20, 15 * 60_000);
      const { email, password, code } = parse(
        z.object({ email: z.email().max(200).transform((value) => value.toLowerCase()), password: z.string().min(1).max(200), code: z.string().max(10).optional() }),
        await readBody(request),
      );
      const outcome = await updateUsers(async (users) => {
        const user = users.find((entry) => entry.email === email);
        if (!user || user.disabled || (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now())) {
          await dummyVerify(password);
          return { ok: false as const, locked: false };
        }
        const fail = () => {
          user.failedLogins += 1;
          if (user.failedLogins >= MAX_FAILURES) {
            user.failedLogins = 0;
            user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString();
            return { ok: false as const, locked: true, user };
          }
          return { ok: false as const, locked: false };
        };
        if (!(await verifyPassword(user.passwordHash, password))) return fail();
        if (user.totpEnabled && user.totpSecret) {
          if (!code) return { ok: false as const, locked: false, needCode: true };
          const step = verifyTotp(user.totpSecret, code.replace(/\s/g, ""), user.totpLastStep);
          if (step === null) return fail();
          user.totpLastStep = step;
        }
        user.failedLogins = 0;
        user.lockedUntil = null;
        return { ok: true as const, user: { ...user } };
      });
      if (outcome.ok) {
        await audit(outcome.user, "login", "user", outcome.user.id);
        const token = sessionToken(outcome.user);
        return setSessionCookie(json({ scope: readyScope(outcome.user), csrfToken: csrfToken(token) }), token);
      }
      if ("needCode" in outcome && outcome.needCode) throw new HttpError(401, "Entrez le code à 6 chiffres de votre application.", { totpRequired: true });
      if (outcome.locked && "user" in outcome && outcome.user) await audit(outcome.user, "lock", "user", outcome.user.id, "trop d'échecs de connexion");
      throw new HttpError(401, LOGIN_FAILED);
    },
  },
  {
    method: "GET",
    path: "auth/me",
    access: "setup",
    handle: async ({ auth }) => json(me(auth!)),
  },
  {
    method: "POST",
    path: "auth/logout",
    access: "setup",
    async handle({ auth }) {
      // Raising the version ends this account's sessions everywhere.
      await updateUsers((users) => {
        const user = users.find((entry) => entry.id === auth!.user.id);
        if (user) user.sessionVersion += 1;
      });
      const response = json({ ok: true });
      response.headers.set("Set-Cookie", `${sessionCookie("").name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`);
      return response;
    },
  },
  {
    method: "POST",
    path: "auth/password",
    access: "setup",
    async handle({ request, auth }) {
      rateLimit(request, "password", 20, 15 * 60_000);
      const { current, next } = parse(z.object({ current: z.string().min(1).max(200), next: z.string().max(200) }), await readBody(request));
      const problem = passwordProblem(next);
      if (problem) throw new HttpError(400, problem);
      if (next === current) throw new HttpError(400, "Choisissez un mot de passe différent de l'actuel.");
      if (!(await verifyPassword(auth!.user.passwordHash, current))) throw new HttpError(400, "Le mot de passe actuel est incorrect.");
      const passwordHash = await hashPassword(next);
      const updated = await updateUsers((users) => {
        const user = users.find((entry) => entry.id === auth!.user.id)!;
        user.passwordHash = passwordHash;
        user.mustChangePassword = false;
        user.sessionVersion += 1; // ends the other sessions
        return { ...user };
      });
      await audit(updated, "password", "user", updated.id);
      // This browser gets a fresh session; every other one is signed out.
      const token = sessionToken(updated);
      return setSessionCookie(json({ scope: readyScope(updated), csrfToken: csrfToken(token) }), token);
    },
  },
  {
    method: "POST",
    path: "auth/totp/setup",
    access: "setup",
    async handle({ auth }) {
      if (auth!.user.totpEnabled) throw new HttpError(409, "La validation en deux étapes est déjà active.");
      const secret = newTotpSecret();
      await updateUsers((users) => {
        users.find((entry) => entry.id === auth!.user.id)!.totpSecret = secret;
      });
      return json({ secret, otpauthUrl: otpauthUrl(secret, auth!.user.email) });
    },
  },
  {
    method: "POST",
    path: "auth/totp/confirm",
    access: "setup",
    async handle({ request, auth }) {
      rateLimit(request, "totp", 20, 15 * 60_000);
      const { code } = parse(z.object({ code: z.string().max(10) }), await readBody(request));
      const updated = await updateUsers((users) => {
        const user = users.find((entry) => entry.id === auth!.user.id)!;
        if (user.totpEnabled || !user.totpSecret) throw new HttpError(409, "Démarrez d'abord la configuration.");
        const step = verifyTotp(user.totpSecret, code.replace(/\s/g, ""), user.totpLastStep);
        if (step === null) throw new HttpError(400, "Code incorrect. Vérifiez l'heure de votre téléphone et réessayez.");
        user.totpEnabled = true;
        user.totpLastStep = step;
        return { ...user };
      });
      await audit(updated, "totp-on", "user", updated.id);
      return json({ scope: readyScope(updated) });
    },
  },

  // ---------------------------------------------------------------- Menu
  { method: "GET", path: "admin/menu", access: "full", handle: async () => json(adminView(await readMenu())) },
  {
    method: "POST",
    path: "admin/categories",
    access: "full",
    async handle({ request, auth }) {
      const body = parse(z.object({ name, tone: z.enum(TONES), image: imagePath.optional() }), await readBody(request));
      const created = await updateMenu((menu) => {
        const id = uniqueId(slugify(body.name), (candidate) => menu.some((category) => category.id === candidate));
        const sectionId = uniqueId(`${id}-plats`, (candidate) => allSectionIds(menu).has(candidate));
        const category = { id, name: body.name, tone: body.tone, image: body.image ?? null, hidden: false, sections: [{ id: sectionId, name: null, items: [] }] };
        menu.push(category);
        return category;
      });
      await audit(auth!.user, "create", "category", created.id, body.name);
      return json(created, 201);
    },
  },
  {
    method: "PATCH",
    path: "admin/categories/:id",
    access: "full",
    async handle({ request, params, auth }) {
      const body = parse(
        z.object({ name: name.optional(), tone: z.enum(TONES).optional(), image: imagePath.optional(), hidden: z.boolean().optional() }),
        await readBody(request),
      );
      const updated = await updateMenu((menu) => Object.assign(findCategory(menu, params.id), body));
      await audit(auth!.user, "update", "category", params.id, Object.keys(body).join(", "));
      return json(updated);
    },
  },
  {
    method: "POST",
    path: "admin/categories/:id/move",
    access: "full",
    async handle({ request, params, auth }) {
      const { direction: dir } = parse(direction, await readBody(request));
      await updateMenu((menu) => move(menu, params.id, dir));
      await audit(auth!.user, "move", "category", params.id, dir);
      return json({ ok: true });
    },
  },
  {
    method: "DELETE",
    path: "admin/categories/:id",
    access: "full",
    async handle({ params, auth }) {
      const removed = await updateMenu((menu) => {
        const category = findCategory(menu, params.id);
        menu.splice(menu.indexOf(category), 1);
        return category;
      });
      await audit(auth!.user, "delete", "category", params.id, removed.name);
      return json({ ok: true });
    },
  },
  {
    method: "POST",
    path: "admin/categories/:id/sections",
    access: "full",
    async handle({ request, params, auth }) {
      const body = parse(z.object({ name }), await readBody(request));
      const section = await updateMenu((menu) => {
        const category = findCategory(menu, params.id);
        const id = uniqueId(`${category.id}-${slugify(body.name)}`, (candidate) => allSectionIds(menu).has(candidate));
        const created = { id, name: body.name, items: [] };
        category.sections.push(created);
        return created;
      });
      await audit(auth!.user, "create", "section", section.id, body.name);
      return json(section, 201);
    },
  },
  {
    method: "PATCH",
    path: "admin/sections/:id",
    access: "full",
    async handle({ request, params, auth }) {
      const body = parse(z.object({ name: name.nullable() }), await readBody(request));
      const section = await updateMenu((menu) => Object.assign(findSection(menu, params.id).section, { name: body.name }));
      await audit(auth!.user, "update", "section", params.id, body.name ?? "(sans titre)");
      return json(section);
    },
  },
  {
    method: "POST",
    path: "admin/sections/:id/move",
    access: "full",
    async handle({ request, params, auth }) {
      const { direction: dir } = parse(direction, await readBody(request));
      await updateMenu((menu) => move(findSection(menu, params.id).category.sections, params.id, dir));
      await audit(auth!.user, "move", "section", params.id, dir);
      return json({ ok: true });
    },
  },
  {
    method: "DELETE",
    path: "admin/sections/:id",
    access: "full",
    async handle({ params, auth }) {
      const removed = await updateMenu((menu) => {
        const { category, section } = findSection(menu, params.id);
        if (category.sections.length <= 1) throw new HttpError(409, "Une catégorie garde au moins une rubrique.");
        category.sections.splice(category.sections.indexOf(section), 1);
        return section;
      });
      await audit(auth!.user, "delete", "section", params.id, removed.name ?? "(sans titre)");
      return json({ ok: true });
    },
  },
  {
    method: "POST",
    path: "admin/sections/:id/items",
    access: "full",
    async handle({ request, params, auth }) {
      const body = parse(itemFields, await readBody(request));
      const item = await updateMenu((menu) => {
        const { section } = findSection(menu, params.id);
        const created = { id: randomUUID(), number: body.number, name: body.name, price: body.priceCents / 100, lines: body.lines, image: body.image, available: body.available };
        section.items.push(created);
        return created;
      });
      await audit(auth!.user, "create", "item", item.id, `${body.number} ${body.name}`);
      return json({ ...item, priceCents: body.priceCents }, 201);
    },
  },
  {
    method: "PATCH",
    path: "admin/items/:id",
    access: "full",
    async handle({ request, params, auth }) {
      const body = parse(itemFields.partial(), await readBody(request));
      const { before, after } = await updateMenu((menu) => {
        const { item } = findItem(menu, params.id);
        const previous = { ...item };
        const { priceCents, ...rest } = body;
        Object.assign(item, rest, priceCents !== undefined ? { price: priceCents / 100 } : {});
        return { before: previous, after: { ...item } };
      });
      const changes = before.price !== after.price ? `prix ${before.price} → ${after.price} dh` : Object.keys(body).join(", ");
      await audit(auth!.user, "update", "item", params.id, `${after.number} ${after.name} : ${changes}`);
      return json({ ...after, priceCents: Math.round(after.price * 100) });
    },
  },
  {
    method: "POST",
    path: "admin/items/:id/move",
    access: "full",
    async handle({ request, params }) {
      const { direction: dir } = parse(direction, await readBody(request));
      await updateMenu((menu) => move(findItem(menu, params.id).section.items, params.id, dir));
      return json({ ok: true });
    },
  },
  {
    method: "DELETE",
    path: "admin/items/:id",
    access: "full",
    async handle({ params, auth }) {
      const removed = await updateMenu((menu) => {
        const { section, item } = findItem(menu, params.id);
        section.items.splice(section.items.indexOf(item), 1);
        return item;
      });
      await audit(auth!.user, "delete", "item", params.id, `${removed.number} ${removed.name}`);
      return json({ ok: true });
    },
  },

  // ---------------------------------------------------------------- Photo upload
  {
    method: "POST",
    path: "admin/uploads",
    access: "full",
    async handle({ request, auth }) {
      rateLimit(request, "uploads", 30, 10 * 60_000);
      // Vercel caps a request body at 4.5 MB; photos above that are refused with a clear message.
      if (Number(request.headers.get("content-length") ?? 0) > 4_400_000) throw new HttpError(413, "Photo trop lourde (4 Mo maximum). Réduisez-la puis réessayez.");
      const form = await request.formData().catch(() => null);
      const file = form?.get("file");
      const kind = form?.get("kind") === "photo" ? "photo" : "dish";
      if (!(file instanceof File)) throw new HttpError(400, "Aucun fichier reçu.");
      const buffer = Buffer.from(await file.arrayBuffer());
      let meta: Metadata;
      try {
        // The browser's claimed type is ignored: decoding proves it is an image (and refuses > 80 megapixels).
        meta = await sharp(buffer, { limitInputPixels: 80_000_000 }).metadata();
      } catch {
        throw new HttpError(415, "Ce fichier n'est pas une image lisible.");
      }
      if (!meta.format || !["jpeg", "png", "webp", "avif", "heif", "gif", "tiff"].includes(meta.format)) throw new HttpError(415, "Format accepté : JPEG, PNG, WebP, AVIF, HEIC.");
      if ((meta.width ?? 0) < 320 || (meta.height ?? 0) < 320) throw new HttpError(422, "Image trop petite : au moins 320 × 320 pixels.");
      const base = `${kind === "dish" ? "d" : "p"}-${randomUUID()}`;
      for (const width of UPLOAD_WIDTHS[kind]) {
        let image = sharp(buffer, { limitInputPixels: 80_000_000 }).rotate();
        image = kind === "dish" ? image.resize(width, width, { fit: "cover", position: "attention" }) : image.resize({ width, withoutEnlargement: true });
        // Re-encoded WebP: EXIF (including GPS position) is dropped.
        await writeFileBytes(`uploads/${base}-${width}.webp`, await image.webp({ quality: 80 }).toBuffer(), "image/webp");
      }
      await audit(auth!.user, "upload", "image", base, kind);
      return json({ url: `/uploads/${base}.webp` }, 201);
    },
  },

  // ---------------------------------------------------------------- Settings and dashboard
  { method: "GET", path: "admin/settings", access: "full", handle: async () => json(await readJson("settings.json", () => DEFAULT_SETTINGS)) },
  {
    method: "PUT",
    path: "admin/settings",
    access: "owner",
    async handle({ request, auth }) {
      const settings = parse(settingsSchema, await readBody(request));
      await updateJson("settings.json", () => DEFAULT_SETTINGS, (current) => Object.assign(current, settings));
      refreshSite();
      await audit(auth!.user, "update", "settings", null, "coordonnées");
      return json(settings);
    },
  },
  {
    method: "GET",
    path: "admin/dashboard",
    access: "full",
    async handle({ auth }) {
      const [menu, settingsRaw, recent] = await Promise.all([readMenu(), readJson("settings.json", () => DEFAULT_SETTINGS), readAudit(200)]);
      const settings = settingsSchema.safeParse(settingsRaw).success ? settingsSchema.parse(settingsRaw) : DEFAULT_SETTINGS;
      const items = menu.flatMap((category) => category.sections.flatMap((section) => section.items));
      const stockPhotos = items.filter((item) => item.image?.startsWith("/images/dishes/")).length;
      const mine = auth!.user.role === "OWNER" ? recent : recent.filter((entry) => entry.userId === auth!.user.id);
      return json({
        counts: {
          categories: menu.length,
          hiddenCategories: menu.filter((category) => category.hidden).length,
          items: items.length,
          soldOut: items.filter((item) => !item.available).length,
          stockPhotos,
          noPhoto: items.filter((item) => !item.image).length,
        },
        checklist: [
          { id: "instagram", label: "Lien Instagram", done: Boolean(settings.instagram), href: "/admin/reglages" },
          { id: "facebook", label: "Lien Facebook", done: Boolean(settings.facebook), href: "/admin/reglages" },
          { id: "address", label: "Adresse (rue et numéro)", done: Boolean(settings.addressStreet), href: "/admin/reglages" },
          {
            id: "photos",
            label: `Vos propres photos (${stockPhotos} plat${stockPhotos > 1 ? "s" : ""} avec une photo de démonstration)`,
            done: stockPhotos === 0,
            href: "/admin/carte",
          },
        ],
        recent: mine.slice(0, 8),
      });
    },
  },

  // ---------------------------------------------------------------- Accounts (owner) and activity log
  { method: "GET", path: "admin/users", access: "owner", handle: async () => json((await listUsers()).map(publicUser)) },
  {
    method: "POST",
    path: "admin/users",
    access: "owner",
    async handle({ request, auth }) {
      const body = parse(
        z.object({ email: z.email().max(200).transform((value) => value.toLowerCase()), name: z.string().trim().min(1).max(80), role: z.enum(["OWNER", "STAFF"]).default("STAFF") }),
        await readBody(request),
      );
      const password = temporaryPassword();
      const passwordHash = await hashPassword(password);
      const user = await updateUsers((users) => {
        if (users.some((entry) => entry.email === body.email)) throw new HttpError(409, "Un compte existe déjà avec cet email.");
        const created = newUser({ ...body, passwordHash });
        users.push(created);
        return created;
      });
      await audit(auth!.user, "create", "user", user.id, `${user.email} (${user.role})`);
      return json({ user: publicUser(user), temporaryPassword: password }, 201);
    },
  },
  {
    method: "PATCH",
    path: "admin/users/:id",
    access: "owner",
    async handle({ request, params, auth }) {
      const body = parse(z.object({ name: z.string().trim().min(1).max(80).optional(), role: z.enum(["OWNER", "STAFF"]).optional(), disabled: z.boolean().optional() }), await readBody(request));
      const user = await updateUsers((users) => {
        const target = users.find((entry) => entry.id === params.id);
        if (!target) throw new HttpError(404, "Compte introuvable.");
        const losesOwner = target.role === "OWNER" && (body.disabled || body.role === "STAFF");
        if (losesOwner && !users.some((entry) => entry.id !== target.id && entry.role === "OWNER" && !entry.disabled)) {
          throw new HttpError(409, "Il doit toujours rester au moins un propriétaire actif.");
        }
        Object.assign(target, body);
        if (body.disabled) target.sessionVersion += 1;
        return { ...target };
      });
      await audit(auth!.user, "update", "user", params.id, Object.keys(body).join(", "));
      return json(publicUser(user));
    },
  },
  {
    method: "POST",
    path: "admin/users/:id/reset",
    access: "owner",
    async handle({ params, auth }) {
      if (params.id === auth!.user.id) throw new HttpError(409, "Utilisez « Mon compte » pour votre propre mot de passe.");
      const password = temporaryPassword();
      const passwordHash = await hashPassword(password);
      await updateUsers((users) => {
        const target = users.find((entry) => entry.id === params.id);
        if (!target) throw new HttpError(404, "Compte introuvable.");
        Object.assign(target, { passwordHash, mustChangePassword: true, totpEnabled: false, totpSecret: null, failedLogins: 0, lockedUntil: null });
        target.sessionVersion += 1;
      });
      await audit(auth!.user, "reset", "user", params.id);
      return json({ temporaryPassword: password });
    },
  },
  {
    method: "DELETE",
    path: "admin/users/:id",
    access: "owner",
    async handle({ params, auth }) {
      if (params.id === auth!.user.id) throw new HttpError(409, "Vous ne pouvez pas supprimer votre propre compte.");
      const removed = await updateUsers((users) => {
        const target = users.find((entry) => entry.id === params.id);
        if (!target) throw new HttpError(404, "Compte introuvable.");
        if (target.role === "OWNER" && !users.some((entry) => entry.id !== target.id && entry.role === "OWNER" && !entry.disabled)) {
          throw new HttpError(409, "Il doit toujours rester au moins un propriétaire actif.");
        }
        users.splice(users.indexOf(target), 1);
        return target;
      });
      await audit(auth!.user, "delete", "user", params.id, removed.email);
      return json({ ok: true });
    },
  },
  {
    method: "GET",
    path: "admin/audit",
    access: "owner",
    async handle({ request }) {
      const limit = Math.min(200, Math.max(1, Number(request.nextUrl.searchParams.get("limit") ?? 50) || 50));
      return json(await readAudit(limit));
    },
  },
];
