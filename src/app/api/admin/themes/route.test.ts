import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { signAdminToken } from "@/lib/auth/admin";
import { DEFAULT_SETTINGS } from "@/lib/festivals/calendar";
import { themeSettingsForPage } from "@/lib/festivals/settings";
import { GET, PUT } from "./route";

// Stubbed delegate: a test must never write into the shared database.
let stored: unknown;
let writes: number;
let failWith: Error | null;

beforeEach(() => {
  Object.assign(process.env, { NODE_ENV: "test", ADMIN_JWT_SECRET: "test-secret-".padEnd(48, "x"), ADMIN_PASSWORD: "pw" });
  stored = undefined;
  writes = 0;
  failWith = null;
  Object.assign(db.siteSetting, {
    findUnique: async () => {
      if (failWith) throw failWith;
      return stored === undefined ? null : { value: stored };
    },
    upsert: async ({ update }: { update: { value: unknown } }) => {
      if (failWith) throw failWith;
      writes++;
      stored = update.value;
    },
  });
});

async function call(handler: (r: NextRequest) => Promise<Response>, method: string, body?: unknown, admin = true) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (admin) headers.cookie = `admin_token=${await signAdminToken()}`;
  return handler(new NextRequest("http://localhost/api/admin/themes", { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }));
}

test("signed out: nothing is read or written", async () => {
  assert.equal((await call(GET, "GET", undefined, false)).status, 401);
  assert.equal((await call(PUT, "PUT", DEFAULT_SETTINGS, false)).status, 401);
  assert.equal(writes, 0);
});

test("nothing saved yet: the defaults", async () => {
  assert.deepEqual((await (await call(GET, "GET")).json()).settings, DEFAULT_SETTINGS);
});

test("what is saved comes back, and says what shows now", async () => {
  const settings = { ...DEFAULT_SETTINGS, mode: "songkran" as const };
  const res = await call(PUT, "PUT", settings);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).showing, "songkran");
  assert.deepEqual((await (await call(GET, "GET")).json()).settings, settings);
});

test("a bad body is refused and not stored", async () => {
  const backwards = { ...DEFAULT_SETTINGS, festivals: { ...DEFAULT_SETTINGS.festivals, christmas: { enabled: true, start: 3, end: 1 } } };
  for (const body of [null, {}, { ...DEFAULT_SETTINGS, mode: "easter" }, backwards]) {
    assert.equal((await call(PUT, "PUT", body)).status, 400);
  }
  assert.equal(writes, 0);
});

test("the database down: the API says so, a page still gets the defaults", async () => {
  failWith = new Error("connection refused");
  assert.equal((await call(GET, "GET")).status, 500);
  assert.equal((await call(PUT, "PUT", DEFAULT_SETTINGS)).status, 500);
  assert.deepEqual(await themeSettingsForPage(), DEFAULT_SETTINGS);
});
