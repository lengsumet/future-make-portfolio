/**
 * The festival themes and when each one shows. Pure and free of React and the
 * database: the admin page, the API and the root layout all read it.
 *
 * The admin picks a start and an end date. They are stored as days before or
 * after the festival itself, so one choice repeats every year and follows the
 * festivals that move with the moon.
 */
export const FESTIVAL_IDS = [
  "christmas",
  "newyear",
  "chinese-newyear",
  "valentine",
  "songkran",
  "loykrathong",
  "halloween",
] as const;

export type FestivalId = (typeof FESTIVAL_IDS)[number];

interface Festival {
  name: string;
  thaiName: string;
  greeting: string;
  /** "MM-DD" every year, or the date for each year when it follows the moon. */
  day: string | Record<number, string>;
  /** Default first and last day, counted from the festival. */
  start: number;
  end: number;
}

/*
  The moon dates are the published ones, not computed: Intl's Chinese calendar
  is a day out for 2027 and 2030, where the new moon falls minutes from midnight
  in Beijing. Add years here before the last one passes; the admin page says so
  when a festival has no date left.
*/
export const FESTIVALS: Record<FestivalId, Festival> = {
  christmas: { name: "Christmas", thaiName: "คริสต์มาส", greeting: "Merry Christmas", day: "12-25", start: -10, end: 1 },
  newyear: { name: "New Year", thaiName: "ปีใหม่", greeting: "Happy New Year", day: "01-01", start: -5, end: 4 },
  "chinese-newyear": {
    name: "Chinese New Year",
    thaiName: "ตรุษจีน",
    greeting: "Happy Chinese New Year",
    day: { 2027: "02-06", 2028: "01-26", 2029: "02-13", 2030: "02-03", 2031: "01-23", 2032: "02-11" },
    start: -4,
    end: 3,
  },
  valentine: { name: "Valentine's Day", thaiName: "วาเลนไทน์", greeting: "Happy Valentine's Day", day: "02-14", start: -3, end: 0 },
  songkran: { name: "Songkran", thaiName: "สงกรานต์", greeting: "Happy Songkran", day: "04-13", start: -3, end: 3 },
  loykrathong: {
    name: "Loy Krathong",
    thaiName: "ลอยกระทง",
    greeting: "Happy Loy Krathong",
    day: { 2027: "11-14", 2028: "11-02", 2029: "11-21", 2030: "11-10" },
    start: -4,
    end: 1,
  },
  halloween: { name: "Halloween", thaiName: "ฮาโลวีน", greeting: "Happy Halloween", day: "10-31", start: -7, end: 0 },
};

/** How far from the festival a start or end date may be set. */
export const MAX_OFFSET_DAYS = 60;

/** A type, not an interface: it is stored as JSON, and only a type alias fits Prisma's JSON input. */
export type FestivalSchedule = {
  enabled: boolean;
  start: number;
  end: number;
};

export interface ThemeSettings {
  /** By date, never, or one theme from now until it is changed. */
  mode: "auto" | "off" | FestivalId;
  festivals: Record<FestivalId, FestivalSchedule>;
}

export const DEFAULT_SETTINGS: ThemeSettings = {
  mode: "auto",
  festivals: Object.fromEntries(
    FESTIVAL_IDS.map((id) => [id, { enabled: true, start: FESTIVALS[id].start, end: FESTIVALS[id].end }]),
  ) as Record<FestivalId, FestivalSchedule>,
};

const DAY_MS = 86_400_000;

/** "YYYY-MM-DD" moved by whole days. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/** Today in Thailand, which has no daylight saving. Visitors abroad see the theme on Thai dates. */
export function bangkokDate(now: number = Date.now()): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
}

export interface FestivalWindow {
  id: FestivalId;
  /** The festival itself. */
  day: string;
  start: string;
  end: string;
}

/** Every showing of one festival that has not ended by `today`, soonest first, up to `years` ahead. */
function upcoming(id: FestivalId, schedule: FestivalSchedule, today: string, years: number): FestivalWindow[] {
  const { day } = FESTIVALS[id];
  const thisYear = Number(today.slice(0, 4));
  const windows: FestivalWindow[] = [];
  // From last year: a window can end up to MAX_OFFSET_DAYS after its festival.
  for (let year = thisYear - 1; year <= thisYear + years; year++) {
    const monthDay = typeof day === "string" ? day : day[year];
    if (!monthDay) continue;
    const date = `${year}-${monthDay}`;
    const end = addDays(date, schedule.end);
    if (end >= today) windows.push({ id, day: date, start: addDays(date, schedule.start), end });
  }
  return windows;
}

/** The showing the admin edits: the one on now, or the next. Null when the date table has run out. */
export function nextWindow(id: FestivalId, schedule: FestivalSchedule, today: string): FestivalWindow | null {
  return upcoming(id, schedule, today, 2)[0] ?? null;
}

/**
 * What the init script needs, most recent start first: where two festivals
 * overlap, the one that began later wins, and the longer one resumes after it.
 */
export function plannedWindows(settings: ThemeSettings, today: string): FestivalWindow[] {
  if (settings.mode !== "auto") return [];
  return FESTIVAL_IDS.filter((id) => settings.festivals[id].enabled)
    .flatMap((id) => upcoming(id, settings.festivals[id], today, 2))
    .sort((a, b) => b.start.localeCompare(a.start) || a.end.localeCompare(b.end));
}

/** The theme showing on a date. THEME_INIT_SCRIPT makes the same choice in the browser. */
export function festivalOn(settings: ThemeSettings, today: string): FestivalId | null {
  if (settings.mode === "off") return null;
  if (settings.mode !== "auto") return settings.mode;
  return plannedWindows(settings, today).find((w) => w.start <= today && today <= w.end)?.id ?? null;
}
