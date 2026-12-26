import path from "node:path";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// No nonces: every page is rendered per request, and Next's own inline
// scripts need 'unsafe-inline'. Outside sources are limited to what the
// site really loads: the Google Maps embed.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "frame-src https://www.google.com https://maps.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

// Static export was dropped when the menu moved to data/menu.json: the
// public menu now reads that file on every request, which needs a real
// Node server to run on (see README "Deploying" section).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Lets every SCSS module start with `@use "abstracts" as *;`.
  sassOptions: {
    loadPaths: [path.join(process.cwd(), "app/styles")],
  },
  // Images are pre-built WebP files (npm run images); the loader picks the
  // right width, so the Next.js image optimizer is never used.
  images: {
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
  },
  // The seed menu is read at run time when nothing is saved yet; make sure every server bundle has it (Vercel).
  outputFileTracingIncludes: { "/**": ["./data/menu.seed.json"] },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // Built photos rarely change; a week of caching, refreshed in the background.
      { source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
    ];
  },
};

export default nextConfig;
