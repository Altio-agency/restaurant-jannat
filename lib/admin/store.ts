import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

/**
 * Where the dashboard keeps its JSON files and uploaded photos.
 * - Vercel Blob (private) when BLOB_READ_WRITE_TOKEN is set (the token Vercel
 *   adds when a Blob store is connected to the project).
 * - Otherwise plain files under STORE_DIR (default: data/), e.g. data/menu.json.
 * Writes are conditional (ETag): if someone else saved in between, the write
 * is refused and retried on fresh data instead of silently overwriting it.
 */

export type Stored = { text: string; etag: string };

export class StoreConflictError extends Error {}

export const usesBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const storeDir = () => path.resolve(process.env.STORE_DIR || "data");
const blobPath = (key: string) => `jannat/${key}`;
const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");

async function streamToBuffer(stream: ReadableStream<Uint8Array>) {
  return Buffer.from(await new Response(stream).arrayBuffer());
}

export async function readText(key: string): Promise<Stored | null> {
  if (usesBlob()) {
    const result = await get(blobPath(key), { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    return { text: (await streamToBuffer(result.stream)).toString("utf8"), etag: result.blob.etag };
  }
  try {
    const text = await fs.readFile(path.join(storeDir(), key), "utf8");
    return { text, etag: hash(text) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Writes `text`; with `etag`, only if the stored version is still that one (else StoreConflictError). */
export async function writeText(key: string, text: string, etag?: string | null): Promise<void> {
  if (usesBlob()) {
    try {
      await put(blobPath(key), text, {
        access: "private",
        contentType: "application/json",
        allowOverwrite: true,
        addRandomSuffix: false,
        cacheControlMaxAge: 60,
        ...(etag ? { ifMatch: etag } : {}),
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) throw new StoreConflictError(key);
      throw error;
    }
    return;
  }
  const file = path.join(storeDir(), key);
  if (etag) {
    const current = await readText(key);
    if (current && current.etag !== etag) throw new StoreConflictError(key);
  }
  await fs.mkdir(path.dirname(file), { recursive: true });
  // Write to a temporary file then rename, so a crash never leaves half a file.
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temporary, text, "utf8");
  await fs.rename(temporary, file);
}

/**
 * Reads a JSON document, applies `change`, writes it back. Retries on a
 * concurrent write (two people saving at once) so no change is lost.
 */
export async function updateJson<T, R>(key: string, fallback: () => T | Promise<T>, change: (value: T) => R | Promise<R>): Promise<R> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const stored = await readText(key);
    const value: T = stored ? (JSON.parse(stored.text) as T) : await fallback();
    const result = await change(value);
    try {
      await writeText(key, `${JSON.stringify(value, null, 2)}\n`, stored?.etag ?? null);
      return result;
    } catch (error) {
      if (!(error instanceof StoreConflictError) || attempt === 3) throw error;
    }
  }
  throw new StoreConflictError(key);
}

export async function readJson<T>(key: string, fallback: () => T | Promise<T>): Promise<T> {
  const stored = await readText(key);
  return stored ? (JSON.parse(stored.text) as T) : fallback();
}

// ---------------------------------------------------------------- Photos

export async function writeFileBytes(key: string, data: Buffer, contentType: string) {
  if (usesBlob()) {
    await put(blobPath(key), data, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: false });
    return;
  }
  const file = path.join(storeDir(), key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
}

export async function readFileBytes(key: string): Promise<Buffer | null> {
  if (usesBlob()) {
    const result = await get(blobPath(key), { access: "private" });
    return result && result.statusCode === 200 ? streamToBuffer(result.stream) : null;
  }
  try {
    return await fs.readFile(path.join(storeDir(), key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
