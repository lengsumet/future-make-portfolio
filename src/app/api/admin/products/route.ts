import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { revalidateCatalogue, toProduct } from "@/lib/products/db";
import { firstIssue, productInputSchema } from "@/lib/products/schema";

/**
 * GET  /api/admin/products — every product, drafts and archived included.
 * POST /api/admin/products — add a product.
 */
export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  // The catalogue is tens of rows; unpaginated on purpose.
  const products = await db.product.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }] });
  return NextResponse.json(products.map(toProduct));
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const parsed = productInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  try {
    const product = await db.product.create({ data: parsed.data });
    revalidateCatalogue();
    return NextResponse.json(toProduct(product), { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: `slug: "${parsed.data.slug}" is already used by another product` }, { status: 409 });
    }
    console.error("[admin/products] POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
