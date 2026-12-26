import { db } from "@/lib/db";
import { DEFAULT_SETTINGS, type ThemeSettings } from "./calendar";
import { parseStoredSettings } from "./schema";

const KEY = "festival-theme";

/** The saved settings, or the defaults when nothing has been saved. Throws when the database does. */
export async function readThemeSettings(): Promise<ThemeSettings> {
  const row = await db.siteSetting.findUnique({ where: { key: KEY }, select: { value: true } });
  if (!row) return DEFAULT_SETTINGS;
  const settings = parseStoredSettings(row.value);
  if (!settings) console.warn(`[themes] the stored "${KEY}" setting is not valid; using the defaults`);
  return settings ?? DEFAULT_SETTINGS;
}

/**
 * One row holding the whole value, written by a single upsert: there is nothing
 * to half-apply, so READ COMMITTED without a transaction is enough. Two admin
 * tabs saving at once: the last one wins.
 */
export async function saveThemeSettings(settings: ThemeSettings): Promise<void> {
  const value = { mode: settings.mode, festivals: settings.festivals };
  await db.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** For the root layout: a colour theme must never take a page down. */
export async function themeSettingsForPage(): Promise<ThemeSettings> {
  try {
    return await readThemeSettings();
  } catch (error) {
    console.error("[themes] settings not read, using the defaults:", error instanceof Error ? error.message : error);
    return DEFAULT_SETTINGS;
  }
}
