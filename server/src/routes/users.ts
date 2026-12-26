import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { audit } from "../lib/audit.ts";
import { handler, HttpError, idParam, parse } from "../lib/http.ts";
import { hashPassword, temporaryPassword } from "../lib/password.ts";

// Owner only (checked where the router is mounted).
export const usersRouter = Router();

const publicUser = {
  id: true,
  email: true,
  name: true,
  role: true,
  totpEnabled: true,
  mustChangePassword: true,
  disabled: true,
  lockedUntil: true,
  createdAt: true,
} as const;

usersRouter.get(
  "/users",
  handler(async (_request, response) => {
    response.json(await db.user.findMany({ select: publicUser, orderBy: { createdAt: "asc" } }));
  }),
);

/** Creates an account with a temporary password, shown once. The person changes it and turns on two-step at first login. */
usersRouter.post(
  "/users",
  handler(async (request, response) => {
    const body = parse(
      z.object({
        email: z
          .email()
          .max(200)
          .transform((value) => value.toLowerCase()),
        name: z.string().trim().min(1).max(80),
        role: z.enum(["OWNER", "STAFF"]).default("STAFF"),
      }),
      request.body,
    );
    if (await db.user.findUnique({ where: { email: body.email } })) throw new HttpError(409, "Un compte existe déjà avec cet email.");
    const password = temporaryPassword();
    const user = await db.user.create({ data: { ...body, passwordHash: await hashPassword(password), mustChangePassword: true }, select: publicUser });
    await audit(request, "create", "user", user.id, `${user.email} (${user.role})`);
    response.status(201).json({ user, temporaryPassword: password });
  }),
);

async function ensureAnotherOwner(userId: string) {
  const owners = await db.user.count({ where: { role: "OWNER", disabled: false, NOT: { id: userId } } });
  if (owners === 0) throw new HttpError(409, "Il doit toujours rester au moins un propriétaire actif.");
}

usersRouter.patch(
  "/users/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    const body = parse(
      z.object({ name: z.string().trim().min(1).max(80).optional(), role: z.enum(["OWNER", "STAFF"]).optional(), disabled: z.boolean().optional() }),
      request.body,
    );
    const target = await db.user.findUnique({ where: { id } });
    if (!target) throw new HttpError(404, "Compte introuvable.");
    if ((body.disabled || body.role === "STAFF") && target.role === "OWNER") await ensureAnotherOwner(id);
    const user = await db.user.update({ where: { id }, data: body, select: publicUser });
    if (body.disabled) await db.session.deleteMany({ where: { userId: id } });
    await audit(request, "update", "user", id, Object.keys(body).join(", "));
    response.json(user);
  }),
);

/** New temporary password and two-step reset (lost phone): the person sets both up again. */
usersRouter.post(
  "/users/:id/reset",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    if (id === request.auth!.user.id) throw new HttpError(409, "Utilisez « Mon compte » pour votre propre mot de passe.");
    if (!(await db.user.findUnique({ where: { id } }))) throw new HttpError(404, "Compte introuvable.");
    const password = temporaryPassword();
    await db.user.update({
      where: { id },
      data: { passwordHash: await hashPassword(password), mustChangePassword: true, totpEnabled: false, totpSecret: null, failedLogins: 0, lockedUntil: null },
    });
    await db.session.deleteMany({ where: { userId: id } });
    await audit(request, "reset", "user", id);
    response.json({ temporaryPassword: password });
  }),
);

usersRouter.delete(
  "/users/:id",
  handler(async (request, response) => {
    const { id } = parse(idParam, request.params);
    if (id === request.auth!.user.id) throw new HttpError(409, "Vous ne pouvez pas supprimer votre propre compte.");
    const target = await db.user.findUnique({ where: { id } });
    if (!target) throw new HttpError(404, "Compte introuvable.");
    if (target.role === "OWNER") await ensureAnotherOwner(id);
    await db.user.delete({ where: { id } });
    await audit(request, "delete", "user", id, target.email);
    response.json({ ok: true });
  }),
);

usersRouter.get(
  "/audit",
  handler(async (request, response) => {
    const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) }), request.query);
    const entries = await db.auditLog.findMany({ take: limit, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, email: true } } } });
    response.json(entries.map(({ ipHash: _ip, ...entry }) => entry));
  }),
);
