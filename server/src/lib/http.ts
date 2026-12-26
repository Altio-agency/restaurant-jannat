import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";

/** An error with a safe message for the client. Anything else becomes a plain 500. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Validates with zod; unknown fields are dropped (no mass assignment). */
export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new HttpError(400, `Donnée invalide : ${first.path.join(".") || "requête"} — ${first.message}`);
  }
  return result.data;
}

/** Lets async route handlers throw; errors go to the error middleware. */
export const handler =
  (fn: (request: Request, response: Response) => Promise<unknown>): RequestHandler =>
  (request, response, next: NextFunction) => {
    fn(request, response).catch(next);
  };

export const idParam = z.object({ id: z.string().min(1).max(100) });
