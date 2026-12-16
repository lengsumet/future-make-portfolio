import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { geoFrom, ipHash } from "@/lib/request";
import { notifyOwnerOfOrder } from "@/lib/chat/notify";

/**
 * Orders one address may place per hour. Anonymous and public, so without a
 * cap one script fills the orders table. Count-then-create, like the chat's
 * start limit: a parallel burst can slip a few past it, which is fine for a
 * cap whose job is stopping a loop, not counting exactly.
 */
const ORDERS_PER_HOUR = 5;

const CheckoutSchema = z.object({
  buyerName: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name is too long"),
  buyerEmail: z.string().trim().max(160).email("Email looks wrong"),
  buyerPhone: z.string().trim().max(30, "Phone is too long").optional(),
  // Only the product is the buyer's choice. Its price and title come from the
  // database: a client-sent price would let anyone order anything for ฿1.
  productId: z.string().min(1).max(64),
  /**
   * The visitor's analytics session, so the purchase joins their funnel. Same
   * bound as /api/track. Only analytics depends on it, so a bad value is
   * dropped (the purchase is keyed on the order instead), never a lost order.
   */
  sessionId: z.string().min(1).max(64).optional().catch(undefined),
  notes: z.string().trim().max(2000, "Notes are too long (2000 characters max)").optional(),
});

/**
 * ORD-YYYYMMDD-XXXXXXXX. Eight hex characters: four random digits gave 10,000
 * numbers a day, and a repeat hit the unique index and lost the order as a 500.
 */
function generateOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `ORD-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = CheckoutSchema.parse(body);

    const hash = ipHash(request);
    const recent = await db.order.count({
      where: { ipHash: hash, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (recent >= ORDERS_PER_HOUR) {
      return NextResponse.json({ error: "Too many orders from this address. Please try again in an hour." }, { status: 429 });
    }

    const product = await db.product.findFirst({
      where: { id: validated.productId, status: "active" },
      select: { id: true, slug: true, title: true, price: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const order = await db.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        buyerName: validated.buyerName,
        buyerEmail: validated.buyerEmail,
        buyerPhone: validated.buyerPhone,
        totalAmount: product.price,
        currency: "THB",
        notes: validated.notes,
        ipHash: hash,
        items: {
          create: [{
            productId: product.id,
            title: product.title,
            price: product.price,
            quantity: 1,
          }],
        },
      },
      // Only what the response and the funnel event need: the row also holds the
      // buyer's ipHash and notes, which an anonymous caller must not get back.
      select: { id: true, orderNumber: true, totalAmount: true, currency: true },
    });

    // The funnel's last step is recorded here, not by the browser, so it counts
    // real orders only. A failure must not fail an order that already exists.
    await db.pageEvent
      .create({
        data: {
          sessionId: validated.sessionId ?? `order:${order.id}`,
          eventType: "purchase_complete",
          page: `/shop/${product.slug}`,
          element: product.id,
          metadata: JSON.stringify({ price: product.price, orderId: order.id }),
          ...geoFrom(request),
        },
      })
      .catch((error) => console.warn("[shop/orders] purchase_complete not recorded:", error));

    notifyOwnerOfOrder({
      orderNumber: order.orderNumber,
      title: product.title,
      price: product.price,
      buyerName: validated.buyerName,
      buyerEmail: validated.buyerEmail,
      notes: validated.notes,
    });

    const { orderNumber, totalAmount, currency } = order;
    return NextResponse.json({ ok: true, order: { orderNumber, totalAmount, currency } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      // One readable line: the checkout form shows `error` as text.
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    console.error("[shop/orders] POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  const orders = await db.order.findMany({
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json(orders);
}

const StatusSchema = z.object({
  orderId: z.string().min(1).max(64),
  status: z.enum(["pending", "paid", "delivered", "cancelled"]),
});

export async function PATCH(request: NextRequest) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  const parsed = StatusSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  }
  const { orderId, status } = parsed.data;

  try {
    const current = await db.order.findUnique({ where: { id: orderId }, select: { paidAt: true } });
    if (!current) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const order = await db.order.update({
      where: { id: orderId },
      data: {
        status,
        // When the money arrived: set once, so marking "paid" again later does not move it.
        ...(status === "paid" && !current.paidAt ? { paidAt: new Date() } : {}),
      },
      include: { items: true },
    });
    return NextResponse.json({ ok: true, order });
  } catch (error) {
    console.error("[shop/orders] PATCH error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
