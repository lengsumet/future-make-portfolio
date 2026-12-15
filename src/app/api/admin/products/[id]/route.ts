import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { revalidateCatalogue, toProduct } from "@/lib/products/db";
import { firstIssue, productInputSchema } from "@/lib/products/schema";

/**
 * PUT /api/admin/products/[id] — replace a product with the form's values.
 *
 * There is no DELETE: order items reference products (ON DELETE RESTRICT) and
 * past orders must keep pointing at what was bought. Taking a product off
 * sale is status "archived".
 */
type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, { params }: Ctx) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const { id } = await params;

  const parsed = productInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  try {
    const product = await db.product.update({ where: { id }, data: parsed.data });
    revalidateCatalogue();
    return NextResponse.json(toProduct(product));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return NextResponse.json({ error: "Product not found" }, { status: 404 });
      if (error.code === "P2002") {
        return NextResponse.json({ error: `slug: "${parsed.data.slug}" is already used by another product` }, { status: 409 });
      }
    }
    console.error("[admin/products/[id]] PUT error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
