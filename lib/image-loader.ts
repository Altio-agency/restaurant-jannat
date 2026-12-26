"use client";

import { imageVariant } from "./image-sets";

/**
 * Custom next/image loader (next.config.ts `images.loaderFile`): serves the
 * WebP files made at build time instead of resizing on the server, so the
 * Next.js image optimizer is never used. Other sources are returned as-is.
 */
export default function imageLoader({ src, width }: { src: string; width: number }) {
  return imageVariant(src, width);
}
