import { db } from "../db.ts";
import { DEFAULT_SETTINGS, settingsSchema, type SiteSettings } from "../../../lib/settings-schema.ts";

export { settingsSchema };

export async function readSettings(): Promise<SiteSettings> {
  const rows = await db.setting.findMany();
  const merged = { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((row) => [row.key, row.value])) };
  const parsed = settingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function writeSettings(settings: SiteSettings) {
  await db.$transaction(Object.entries(settings).map(([key, value]) => db.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));
}
