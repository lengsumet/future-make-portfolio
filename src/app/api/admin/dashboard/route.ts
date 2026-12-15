import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { shopFunnel, uniqueVisitors } from "@/lib/analytics";

/** GET /api/admin/dashboard — all-time headline figures. */
export async function GET(request: NextRequest) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const [byStatus, funnel, visitors] = await Promise.all([
      db.order.groupBy({ by: ["status"], _count: { _all: true }, _sum: { totalAmount: true } }),
      shopFunnel(),
      uniqueVisitors(),
    ]);

    const count = (status: string) => byStatus.find((s) => s.status === status)?._count._all ?? 0;
    // Revenue is money received: paid and delivered orders only.
    const totalRevenue = byStatus
      .filter((s) => s.status === "paid" || s.status === "delivered")
      .reduce((sum, s) => sum + (s._sum.totalAmount ?? 0), 0);

    return NextResponse.json({
      revenue: { total: totalRevenue, currency: "THB" },
      orders: {
        total: byStatus.reduce((sum, s) => sum + s._count._all, 0),
        pending: count("pending"),
        paid: count("paid"),
        delivered: count("delivered"),
      },
      visitors: { total: visitors, pageViews: funnel.pageViews },
      shopFunnel: { productViews: funnel.productViews, checkoutStarts: funnel.checkoutStarts, purchases: funnel.purchases },
    });
  } catch (error) {
    console.error("[admin/dashboard] GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
