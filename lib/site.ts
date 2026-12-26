/**
 * Site-wide facts used by metadata, the sitemap and structured data.
 * NEXT_PUBLIC_SITE_URL is the public address (e.g. https://espacejannat.ma);
 * `npm run check:release` fails while it is not set.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** WhatsApp number in international format, without "+" (as wa.me expects). */
export const WHATSAPP_NUMBER = "212648899502";

export const BUSINESS = {
  name: "Espace Jannat",
  telephone: "+212648899502",
  email: "espacejannat1@gmail.com",
  city: "Tanger",
  country: "MA",
  latitude: 35.7691554,
  longitude: -5.7628984,
  currency: "MAD",
};
