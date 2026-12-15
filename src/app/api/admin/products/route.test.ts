import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { signAdminToken } from "@/lib/auth/admin";
import { productInputSchema } from "@/lib/products/schema";
import { GET, POST } from "./route";
import { PUT } from "./[id]/route";

// Stubbed delegates: the only database is the shared Neon one, and a test must
// never write products into it.
let writes: { op: string; args: { where?: unknown; data: Record<string, unknown> } }[];
let failWith: Error | null;

const row = (data: Record<string, unknown>) => ({
  id: "p1",
  currency: "THB",
  createdAt: new Date(),
  updatedAt: new Date(),
  ...data,
});

beforeEach(() => {
  Object.assign(process.env, { NODE_ENV: "test", ADMIN_JWT_SECRET: "test-secret-".padEnd(48, "x"), ADMIN_PASSWORD: "pw" });
  writes = [];
  failWith = null;
  Object.assign(db.product, {
    findMany: async () => [row({ ...VALID, images: [], demoLogin: "not an array", category: "weird", status: "active" })],
    create: async (args: { data: Record<string, unknown> }) => {
      writes.push({ op: "create", args });
      if (failWith) throw failWith;
      return row(args.data);
    },
    update: async (args: { where: unknown; data: Record<string, unknown> }) => {
      writes.push({ op: "update", args });
      if (failWith) throw failWith;
      return row(args.data);
    },
  });
});

const VALID = {
  slug: "enterprise-wms",
  title: "Enterprise WMS",
  category: "fullstack",
  shortDescription: "Warehouse",
  longDescription: "",
  price: 39900,
  thumbnail: "/images/showcase/wms.png",
  images: ["/images/showcase/wms.png", "https://cdn.example.com/shot.png"],
  demoUrl: "https://future-make-wms.vercel.app",
  demoLogin: [{ role: "Admin", email: "admin@wms.com", password: "admin123" }],
  techStack: ["Next.js"],
  features: [],
  deliverables: [],
  status: "active",
  featured: false,
};

async function call(handler: (r: NextRequest) => Promise<Response>, init: { method: string; body?: unknown; admin?: boolean }) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (init.admin !== false) headers.cookie = `admin_token=${await signAdminToken()}`;
  return handler(
    new NextRequest("http://localhost/api/admin/products", {
      method: init.method,
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    }),
  );
}

const put = (id: string) => (r: NextRequest) => PUT(r, { params: Promise.resolve({ id }) });

test("every admin products route answers 401 without an admin session, and writes nothing", async () => {
  assert.equal((await call(GET, { method: "GET", admin: false })).status, 401);
  assert.equal((await call(POST, { method: "POST", body: VALID, admin: false })).status, 401);
  assert.equal((await call(put("p1"), { method: "PUT", body: VALID, admin: false })).status, 401);
  assert.equal(writes.length, 0);
});

test("a valid product is created from the parsed input only: unknown keys and stray whitespace never reach the database", async () => {
  const res = await call(POST, { method: "POST", body: { ...VALID, title: "  Enterprise WMS  ", id: "forged", currency: "USD" } });

  assert.equal(res.status, 201);
  assert.equal(writes.length, 1);
  const data = writes[0].args.data;
  assert.equal(data.title, "Enterprise WMS");
  assert.equal("id" in data, false);
  assert.equal("currency" in data, false);
});

test("invalid input answers 400 with one readable line naming the field, and writes nothing", async () => {
  const cases: [Record<string, unknown>, RegExp][] = [
    [{ ...VALID, price: 99.5 }, /^price: /],
    [{ ...VALID, price: -1 }, /^price: /],
    [{ ...VALID, slug: "Has Spaces" }, /^slug: /],
    [{ ...VALID, images: ["javascript:alert(1)"] }, /^images\.0: /],
    [{ ...VALID, images: ["//evil.example/x.png"] }, /^images\.0: /],
    [{ ...VALID, demoUrl: "http://insecure.example" }, /^demoUrl: /],
    [{ ...VALID, status: "deleted" }, /^status: /],
  ];
  for (const [body, pattern] of cases) {
    const res = await call(POST, { method: "POST", body });
    assert.equal(res.status, 400, JSON.stringify(body));
    const { error } = await res.json();
    assert.equal(typeof error, "string");
    assert.match(error, pattern);
  }
  assert.equal(writes.length, 0);
});

test("a duplicate slug answers 409, not 500", async () => {
  failWith = new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "test" });
  const res = await call(POST, { method: "POST", body: VALID });
  assert.equal(res.status, 409);
  assert.match((await res.json()).error, /enterprise-wms/);
});

test("updating a product that does not exist answers 404", async () => {
  failWith = new Prisma.PrismaClientKnownRequestError("missing", { code: "P2025", clientVersion: "test" });
  const res = await call(put("nope"), { method: "PUT", body: VALID });
  assert.equal(res.status, 404);
});

test("an update replaces the product by id with the parsed input", async () => {
  const res = await call(put("p1"), { method: "PUT", body: { ...VALID, status: "archived" } });
  assert.equal(res.status, 200);
  assert.deepEqual(writes[0].args.where, { id: "p1" });
  assert.equal(writes[0].args.data.status, "archived");
});

test("rows the schema never saw are coerced on the way out, not trusted", async () => {
  const [p] = await (await call(GET, { method: "GET" })).json();
  assert.deepEqual(p.demoLogin, []);
  assert.equal(p.category, "fullstack");
});

test("every entry in prisma/products.json passes the schema, so seeding an empty database cannot fail", () => {
  const entries = JSON.parse(readFileSync("prisma/products.json", "utf8")) as Record<string, unknown>[];
  assert.ok(entries.length > 0);
  for (const { id: _id, ...entry } of entries) {
    void _id;
    const parsed = productInputSchema.safeParse({ demoLogin: [], ...entry });
    assert.ok(parsed.success, `${entry.slug}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues)}`);
  }
});
