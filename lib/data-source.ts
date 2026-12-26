import { cache } from "react";
import { readJson } from "./admin/store";
import { DEFAULT_SETTINGS, settingsSchema, type SiteSettings } from "./settings-schema";

/** Business details saved in the dashboard (settings.json in the store), else the defaults. Read once per request. */
export const getSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const parsed = settingsSchema.safeParse(await readJson("settings.json", () => DEFAULT_SETTINGS));
    return parsed.success ? parsed.data : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
});
