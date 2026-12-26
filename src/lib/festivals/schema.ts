import { z } from "zod";
import { DEFAULT_SETTINGS, FESTIVAL_IDS, MAX_OFFSET_DAYS, type ThemeSettings } from "./calendar";

const offset = z.number().int().min(-MAX_OFFSET_DAYS).max(MAX_OFFSET_DAYS);

const scheduleSchema = z
  .object({ enabled: z.boolean(), start: offset, end: offset })
  .refine((s) => s.start <= s.end, { message: "must start on or before the day it ends" });

/** What the admin API accepts: a mode and a schedule for every festival. */
export const themeSettingsSchema = z.object({
  mode: z.enum(["auto", "off", ...FESTIVAL_IDS]),
  festivals: z.record(z.enum(FESTIVAL_IDS), scheduleSchema),
});

/**
 * A stored value as settings. Festivals added to the code after it was saved
 * take their defaults; a value that does not parse is null, not half-read.
 */
export function parseStoredSettings(value: unknown): ThemeSettings | null {
  const stored = z.object({ festivals: z.record(z.string(), z.unknown()) }).loose().safeParse(value);
  if (!stored.success) return null;
  const known = Object.fromEntries(
    FESTIVAL_IDS.map((id) => [id, stored.data.festivals[id] ?? DEFAULT_SETTINGS.festivals[id]]),
  );
  const parsed = themeSettingsSchema.safeParse({ ...stored.data, festivals: known });
  return parsed.success ? parsed.data : null;
}
