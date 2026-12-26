import { readFileBytes } from "@/lib/admin/store";

/**
 * Photos uploaded in the dashboard (private storage), served at
 * /uploads/<name>-<width>.webp. Names are random and never reused, so
 * browsers and Vercel's cache may keep them for a year.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[dp]-[0-9a-f-]{36}-\d{3,4}\.webp$/.test(file)) return new Response("Not found", { status: 404 });
  const bytes = await readFileBytes(`uploads/${file}`);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
