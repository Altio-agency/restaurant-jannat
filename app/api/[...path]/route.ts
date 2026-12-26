import type { NextRequest } from "next/server";
import { adminEnabled } from "@/lib/admin/config";
import { HttpError, json } from "@/lib/admin/http";
import { type Context, routes } from "@/lib/admin/routes";
import { checkWrite, readSession } from "@/lib/admin/session";

/**
 * Every dashboard API call goes through this one function (Vercel's free plan
 * counts functions): match the route, check the session and its access level,
 * check CSRF/Origin on writes, then run the route.
 */

function match(method: string, segments: string[]) {
  for (const route of routes) {
    if (route.method !== method) continue;
    const pattern = route.path.split("/");
    if (pattern.length !== segments.length) continue;
    const params: Record<string, string> = {};
    const ok = pattern.every((part, index) => {
      if (part.startsWith(":")) {
        const value = segments[index];
        if (!/^[\w-]{1,100}$/.test(value)) return false;
        params[part.slice(1)] = value;
        return true;
      }
      return part === segments[index];
    });
    if (ok) return { route, params };
  }
  return null;
}

async function handle(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (!adminEnabled()) return json({ error: "Introuvable." }, 404);
  const found = match(request.method, (await params).path);
  if (!found) return json({ error: "Introuvable." }, 404);
  const { route } = found;

  try {
    const auth = await readSession(request);
    if (request.method !== "GET") {
      const problem = checkWrite(request, auth);
      if (problem) return json({ error: problem }, problem.startsWith("Format") ? 415 : 403);
    }
    if (route.access !== "public") {
      if (!auth) return json({ error: "Connexion requise." }, 401);
      if (auth.scope !== "full" && route.access !== "setup") return json({ error: "Terminez d'abord la configuration du compte.", setup: true }, 403);
      if (route.access === "owner" && auth.user.role !== "OWNER") return json({ error: "Réservé au propriétaire." }, 403);
    }
    const context: Context = { request, params: found.params, auth };
    return await route.handle(context);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message, ...error.extra }, error.status);
    // No stack trace leaves the server.
    console.error("admin api error", request.method, request.nextUrl.pathname, error);
    return json({ error: "Erreur du serveur." }, 500);
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
