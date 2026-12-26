import type { Request } from "express";
import { db } from "../db.ts";
import { hashIp } from "./crypto.ts";

/** Records who changed what. `detail` is a short summary: never passwords, tokens or full bodies. */
export async function audit(request: Request, action: string, entity: string, entityId?: string | null, detail = "") {
  await db.auditLog.create({
    data: { userId: request.auth?.user.id ?? null, action, entity, entityId: entityId ?? null, detail: detail.slice(0, 300), ipHash: hashIp(request.ip) },
  });
}
