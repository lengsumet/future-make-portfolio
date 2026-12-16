import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { dailyViews, locations, parseRange, rangeStart, recentVisits, shopFunnel, uniqueVisitors } from "@/lib/analytics";
import type { AnalyticsSummary } from "@/types/analytics";

/** GET /api/admin/analytics?range=7d|30d|90d — every figure is for the chosen window. */
export async function GET(request: NextRequest) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const range = parseRange(request.nextUrl.searchParams.get("range"));
    const since = rangeStart(range);

    const [funnel, totalVisitors, topPageCounts, days, recentEvents, places, visits] = await Promise.all([
      shopFunnel(since),
      uniqueVisitors(since),
      db.pageEvent.groupBy({
        by: ["page"],
        where: { eventType: "page_view", createdAt: { gte: since } },
        _count: { page: true },
        orderBy: { _count: { page: "desc" } },
        take: 10,
      }),
      dailyViews(since),
      db.pageEvent.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      locations(since),
      recentVisits(),
    ]);

    const summary: AnalyticsSummary = {
      range,
      totalVisitors,
      totalPageViews: funnel.pageViews,
      conversionRate: funnel.productViews > 0 ? Number(((funnel.purchases / funnel.productViews) * 100).toFixed(2)) : 0,
      topPages: topPageCounts.map((p) => ({ page: p.page, views: p._count.page })),
      dailyViews: days,
      shopFunnel: { productViews: funnel.productViews, checkoutStarts: funnel.checkoutStarts, purchases: funnel.purchases },
      locations: places,
      recentVisits: visits,
    };
    return NextResponse.json({ summary, recentEvents });
  } catch (error) {
    console.error("[admin/analytics] GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
