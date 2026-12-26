import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import sharp, { type Metadata } from "sharp";
import { z } from "zod";
import { env } from "../env.ts";
import { audit } from "../lib/audit.ts";
import { handler, HttpError, parse } from "../lib/http.ts";
import { limits } from "../lib/rate-limit.ts";
import { UPLOAD_WIDTHS } from "../../../lib/image-sets.ts";

const MAX_BYTES = 40 * 1024 * 1024; // playbook: 40 MB
const MAX_PIXELS = 80_000_000; // playbook: refuse over 80 megapixels before decoding
const FORMATS = new Set(["jpeg", "png", "webp", "avif", "heif", "gif", "tiff"]);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1, fields: 2 } });

export const uploadsRouter = Router();

/**
 * POST /api/admin/uploads (multipart: file, kind = "dish" | "photo").
 * The browser's claimed type is ignored: sharp decodes the file, so anything
 * that is not really an image is refused. The photo is re-encoded to WebP in
 * several widths with a random name; EXIF (including GPS position) is dropped.
 */
uploadsRouter.post(
  "/uploads",
  limits.uploads(),
  upload.single("file"),
  handler(async (request, response) => {
    const { kind } = parse(z.object({ kind: z.enum(["dish", "photo"]).default("dish") }), request.body ?? {});
    const file = request.file;
    if (!file) throw new HttpError(400, "Aucun fichier reçu.");

    let meta: Metadata;
    try {
      meta = await sharp(file.buffer, { limitInputPixels: MAX_PIXELS }).metadata();
    } catch {
      throw new HttpError(415, "Ce fichier n'est pas une image lisible.");
    }
    if (!meta.format || !FORMATS.has(meta.format)) throw new HttpError(415, "Format accepté : JPEG, PNG, WebP, AVIF, HEIC.");
    if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_PIXELS) throw new HttpError(413, "Image trop grande (plus de 80 mégapixels).");
    if ((meta.width ?? 0) < 320 || (meta.height ?? 0) < 320) throw new HttpError(422, "Image trop petite : au moins 320 × 320 pixels.");

    await mkdir(env.uploadDir, { recursive: true });
    const prefix = kind === "dish" ? "d" : "p";
    const name = `${prefix}-${randomUUID()}`;
    const widths = UPLOAD_WIDTHS[kind];
    for (const width of widths) {
      let image = sharp(file.buffer, { limitInputPixels: MAX_PIXELS }).rotate();
      image = kind === "dish" ? image.resize(width, width, { fit: "cover", position: "attention" }) : image.resize({ width, withoutEnlargement: true });
      await image.webp({ quality: 80 }).toFile(path.join(env.uploadDir, `${name}-${width}.webp`));
    }

    const url = `/uploads/${name}.webp`;
    await audit(request, "upload", "image", name, kind);
    response.status(201).json({ url });
  }),
);
