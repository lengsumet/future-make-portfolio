import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { toProduct } from "@/lib/products/db";

/** GET /api/shop/products — the public catalogue: active products only. */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const featured = searchParams.get("featured");

  const products = await db.product.findMany({
    where: {
      status: "active",
      ...(category ? { category } : {}),
      ...(featured === "true" ? { featured: true } : {}),
    },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(products.map(toProduct));
}
