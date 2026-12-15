import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Analytics figures shared by the admin dashboard and the analytics screen.
 * Everything is counted in SQL: the earlier code pulled every session row
 * (and every page view of the week) into memory just to take `.length`, which
 * grows with the life of the site.
 *
 * Days are Bangkok days. createdAt is stored as UTC without a zone, so it is
 * read as UTC first, then shifted: a view at 01:00 Thai time belongs to that
 * Thai date, not the UTC day before.
 */
export const SITE_TIME_ZONE = "Asia/Bangkok";

export const RANGES = { "7d": 7, "30d": 30, "90d": 90 } as const;
export type Range = keyof typeof RANGES;

export function parseRange(value: string | null): Range {
  // hasOwn, not `in`: "__proto__" is `in` every object literal.
  return value && Object.hasOwn(RANGES, value) ? (value as Range) : "7d";
}

/** Start of the window: midnight Bangkok time, (days - 1) days ago, so "7d" is today plus the six days before. */
export function rangeStart(range: Range, now = new Date()): Date {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: SITE_TIME_ZONE }).format(now); // YYYY-MM-DD
  const midnight = new Date(`${today}T00:00:00+07:00`);
  return new Date(midnight.getTime() - (RANGES[range] - 1) * 24 * 60 * 60 * 1000);
}

const createdSince = (since?: Date) => (since ? { createdAt: { gte: since } } : {});

export async function shopFunnel(since?: Date) {
  const rows = await db.pageEvent.groupBy({
    by: ["eventType"],
    where: { eventType: { in: ["product_view", "checkout_start", "purchase_complete", "page_view"] }, ...createdSince(since) },
    _count: { _all: true },
  });
  const n = (type: string) => rows.find((r) => r.eventType === type)?._count._all ?? 0;
  return {
    pageViews: n("page_view"),
    productViews: n("product_view"),
    checkoutStarts: n("checkout_start"),
    purchases: n("purchase_complete"),
  };
}

export async function uniqueVisitors(since?: Date): Promise<number> {
  const [row] = await db.$queryRaw<{ n: number }[]>`
    SELECT COUNT(DISTINCT "sessionId")::int AS n
    FROM "PageEvent"
    WHERE "eventType" = 'page_view'
    ${since ? Prisma.sql`AND "createdAt" >= ${since}` : Prisma.empty}`;
  return row?.n ?? 0;
}

/** Page views per Bangkok day from `since`, every day present (zero-filled) so the chart has no gaps. */
export async function dailyViews(since: Date, now = new Date()): Promise<{ date: string; views: number }[]> {
  const rows = await db.$queryRaw<{ day: string; views: number }[]>`
    SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${SITE_TIME_ZONE}, 'YYYY-MM-DD') AS day,
           COUNT(*)::int AS views
    FROM "PageEvent"
    WHERE "eventType" = 'page_view' AND "createdAt" >= ${since}
    GROUP BY 1`;
  const byDay = new Map(rows.map((r) => [r.day, r.views]));
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: SITE_TIME_ZONE });
  const days: { date: string; views: number }[] = [];
  for (let t = since.getTime(); t <= now.getTime(); t += 24 * 60 * 60 * 1000) {
    const date = fmt.format(new Date(t));
    days.push({ date, views: byDay.get(date) ?? 0 });
  }
  return days;
}
