import { z } from "zod";

// Business details the owner edits in the admin. Shared by the API (which
// saves them) and the website (which shows them), so both apply the same rules.

const optionalHttpsUrl = z.union([z.url({ protocol: /^https$/ }).max(300), z.literal("")]);

export const settingsSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s.-]{6,20}$/, "numéro invalide"),
  whatsapp: z
    .string()
    .trim()
    .regex(/^\d{8,15}$/, "numéro WhatsApp : chiffres seulement, avec l'indicatif (ex. 212612345678)"),
  email: z.email().max(200),
  addressStreet: z.string().trim().max(200),
  city: z.string().trim().min(1).max(80),
  instagram: optionalHttpsUrl,
  facebook: optionalHttpsUrl,
  hoursNote: z.string().trim().min(1).max(120),
});

export type SiteSettings = z.infer<typeof settingsSchema>;

/** Used until the owner saves real values in the admin (and when the site runs without the API). */
export const DEFAULT_SETTINGS: SiteSettings = {
  phone: "+212 6 48 89 95 02",
  whatsapp: "212648899502",
  email: "espacejannat1@gmail.com",
  addressStreet: "",
  city: "Tanger",
  instagram: "",
  facebook: "",
  hoursNote: "Ouvert 24h/24, 7j/7",
};

/** "+212 6 48 89 95 02" → "+212648899502", for tel: links. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
