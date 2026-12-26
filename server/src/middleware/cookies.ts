import type { NextFunction, Request, Response } from "express";

/** Reads the Cookie header into request.cookies (a few lines instead of another dependency). */
export function cookies(request: Request, _response: Response, next: NextFunction) {
  const jar: Record<string, string> = {};
  for (const part of (request.get("cookie") ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    try {
      jar[name] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      // Malformed value: ignore that cookie.
    }
  }
  request.cookies = jar;
  next();
}
