/** Small shared request-body checks for the menu API routes — no schema library, just what's needed here. */

export class ValidationError extends Error {}
export class NotFoundError extends Error {}

export function handleKnownError(error: unknown): Response | null {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof NotFoundError) return Response.json({ error: error.message }, { status: 404 });
  return null;
}

export function requireString(value: unknown, field: string, { allowEmpty = false } = {}): string {
  if (typeof value !== "string" || (!allowEmpty && !value.trim())) throw new ValidationError(`${field} is required.`);
  return value;
}

export function optionalString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new ValidationError(`${field} must be text.`);
  return value.trim() || null;
}

export function requirePrice(value: unknown): number {
  const price = typeof value === "string" ? Number(value) : value;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) throw new ValidationError("Price must be a positive number.");
  return Math.round(price * 100) / 100;
}

export function optionalLines(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || !value.every((line) => typeof line === "string")) throw new ValidationError("Description lines must be a list of text.");
  return value.map((line) => line.trim()).filter(Boolean);
}

export async function parseJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body as Record<string, unknown>;
  } catch {
    throw new ValidationError("Malformed request body.");
  }
}
