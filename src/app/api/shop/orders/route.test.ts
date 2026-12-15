import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { PATCH, POST } from "./route";

// Stubbed delegates: the only database available is the shared Neon one, and
// a test must never write orders into it.
const PRODUCT = { id: "p-wms", slug: "enterprise-wms", title: "Enterprise WMS", price: 39900 };
let created: { data: Record<string, unknown> } | null;
const events: Record<string, unknown>[] = [];
let recentOrders: number;
let countedWhere: Record<string, unknown> | null;

beforeEach(() => {
  created = null;
  events.length = 0;
  recentOrders = 0;
  countedWhere = null;
  Object.assign(db.product, {
    findFirst: async ({ where }: { where: { id: string; status: string } }) =>
      where.id === PRODUCT.id && where.status === "active" ? PRODUCT : null,
  });
  Object.assign(db.order, {
    count: async ({ where }: { where: Record<string, unknown> }) => {
      countedWhere = where;
      return recentOrders;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      created = args;
      return { id: "o1", orderNumber: "ORD-TEST", items: [] };
    },
  });
  Object.assign(db.pageEvent, {
    create: async ({ data }: { data: Record<string, unknown> }) => {
      events.push(data);
      return { id: 1 };
    },
  });
});

function checkout(body: Record<string, unknown>) {
  return POST(
    new NextRequest("http://localhost/api/shop/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

const buyer = { buyerName: "Somchai", buyerEmail: "somchai@example.com" };

test("a forged price is ignored: the order carries the database price and title", async () => {
  const res = await checkout({ ...buyer, productId: PRODUCT.id, price: 1, productTitle: "Free stuff" });

  assert.equal(res.status, 201);
  assert.ok(created, "order was not created");
  assert.equal(created.data.totalAmount, 39900);
  const item = (created.data.items as { create: Record<string, unknown>[] }).create[0];
  assert.equal(item.price, 39900);
  assert.equal(item.title, "Enterprise WMS");
});

test("an unknown or inactive product answers 404 and creates nothing", async () => {
  const res = await checkout({ ...buyer, productId: "does-not-exist" });

  assert.equal(res.status, 404);
  assert.equal(created, null);
});

test("purchase_complete is recorded by the server under the visitor's session, with the database price", async () => {
  await checkout({ ...buyer, productId: PRODUCT.id, price: 1, sessionId: "s-1730000000000-abc1234" });

  assert.equal(events.length, 1);
  assert.equal(events[0].eventType, "purchase_complete");
  assert.equal(events[0].sessionId, "s-1730000000000-abc1234");
  assert.equal(events[0].element, PRODUCT.id);
  assert.deepEqual(JSON.parse(events[0].metadata as string), { price: 39900, orderId: "o1" });
});

test("without a session the purchase is still recorded, keyed on the order", async () => {
  await checkout({ ...buyer, productId: PRODUCT.id });

  assert.equal(events.length, 1);
  assert.equal(events[0].sessionId, "order:o1");
});

test("an invalid session id is dropped: the order is still created and the purchase keyed on it", async () => {
  for (const sessionId of ["s".repeat(100), "", 42, { evil: true }]) {
    created = null;
    events.length = 0;
    const res = await checkout({ ...buyer, productId: PRODUCT.id, sessionId });

    assert.equal(res.status, 201, `sessionId ${JSON.stringify(sessionId)} lost the order`);
    assert.ok(created, "order was not created");
    assert.equal(events[0].sessionId, "order:o1");
  }
});

test("a validation failure answers 400 with a readable sentence, never an issues array", async () => {
  const cases: [Record<string, unknown>, RegExp][] = [
    [{ ...buyer, buyerName: "A", productId: PRODUCT.id }, /at least 2 characters/],
    [{ ...buyer, buyerEmail: "nope", productId: PRODUCT.id }, /Email/],
    [{ ...buyer, notes: "x".repeat(2001), productId: PRODUCT.id }, /Notes are too long/],
    [{ ...buyer, buyerPhone: "1".repeat(31), productId: PRODUCT.id }, /Phone is too long/],
  ];
  for (const [body, pattern] of cases) {
    const res = await checkout(body);
    assert.equal(res.status, 400);
    const { error } = await res.json();
    assert.equal(typeof error, "string", `error for ${JSON.stringify(body).slice(0, 60)} is not a string`);
    assert.match(error, pattern);
  }
  assert.equal(created, null);
});

test("an address at the hourly limit gets 429 and no order", async () => {
  recentOrders = 5;
  const res = await checkout({ ...buyer, productId: PRODUCT.id });

  assert.equal(res.status, 429);
  assert.equal(created, null);
});

test("the limit counts this address's orders in the last hour, and the order records the address hash", async () => {
  recentOrders = 4;
  const before = Date.now();
  const res = await checkout({ ...buyer, productId: PRODUCT.id });

  assert.equal(res.status, 201);
  assert.ok(countedWhere);
  const since = (countedWhere.createdAt as { gte: Date }).gte.getTime();
  assert.ok(Math.abs(before - 60 * 60 * 1000 - since) < 5000, "window is not one hour");
  assert.equal(created?.data.ipHash, countedWhere.ipHash);
  assert.match(String(created?.data.ipHash), /^[0-9a-f]{32}$/);
});

test("order numbers carry 8 random hex characters, so a busy day does not repeat one", async () => {
  const numbers = new Set<string>();
  for (let i = 0; i < 200; i++) {
    await checkout({ ...buyer, productId: PRODUCT.id });
    const n = String(created?.data.orderNumber);
    assert.match(n, /^ORD-\d{8}-[0-9A-F]{8}$/);
    numbers.add(n);
  }
  assert.equal(numbers.size, 200);
});

test("a body that is not JSON answers 400, not 500", async () => {
  const res = await POST(
    new NextRequest("http://localhost/api/shop/orders", { method: "POST", headers: { "content-type": "application/json" }, body: "{oops" }),
  );
  assert.equal(res.status, 400);
});

test("the buyer gets back the order number, never the stored row (ipHash, notes, id)", async () => {
  Object.assign(db.order, {
    create: async (args: { data: Record<string, unknown>; select?: Record<string, boolean> }) => {
      created = args;
      const row: Record<string, unknown> = { id: "o1", orderNumber: "ORD-TEST", totalAmount: 39900, currency: "THB", ipHash: "h", notes: "n" };
      // Behave like Prisma: return only the selected fields.
      return args.select ? Object.fromEntries(Object.keys(args.select).map((k) => [k, row[k]])) : row;
    },
  });
  const res = await checkout({ ...buyer, productId: PRODUCT.id, notes: "secret note" });
  const body = await res.json();

  assert.equal(res.status, 201);
  assert.deepEqual(body.order, { orderNumber: "ORD-TEST", totalAmount: 39900, currency: "THB" });
});

test("an admin status change accepts only the four statuses, and paidAt is set once, not moved by a second 'paid'", async () => {
  process.env.ADMIN_JWT_SECRET = "test-secret-".padEnd(48, "x");
  process.env.ADMIN_PASSWORD = "pw";
  const { signAdminToken } = await import("@/lib/auth/admin");
  const cookie = `admin_token=${await signAdminToken()}`;
  let updated: { data: Record<string, unknown> } | null = null;
  let paidAt: Date | null = null;
  Object.assign(db.order, {
    findUnique: async () => ({ paidAt }),
    update: async (args: { data: Record<string, unknown> }) => {
      updated = args;
      return { id: "o1", items: [] };
    },
  });
  const patch = (body: unknown) =>
    PATCH(new NextRequest("http://localhost/api/shop/orders", { method: "PATCH", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) }));

  assert.equal((await patch({ orderId: "o1", status: "refunded!" })).status, 400);
  assert.equal((await patch({ orderId: "o1", status: { not: "paid" } })).status, 400);
  assert.equal(updated, null);

  assert.equal((await patch({ orderId: "o1", status: "paid" })).status, 200);
  assert.ok(updated!.data.paidAt instanceof Date);

  paidAt = new Date("2026-12-01T00:00:00Z");
  updated = null;
  await patch({ orderId: "o1", status: "paid" });
  assert.equal("paidAt" in updated!.data, false);
});
