import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "@/lib/db";
import { dailyViews, parseRange, rangeStart } from "./analytics";

test("an unknown range falls back to 7d rather than an unbounded query", () => {
  assert.equal(parseRange(null), "7d");
  assert.equal(parseRange("365d"), "7d");
  assert.equal(parseRange("__proto__"), "7d");
  assert.equal(parseRange("90d"), "90d");
});

test("a window starts at Bangkok midnight, not UTC midnight", () => {
  // 2026-12-15 01:30 in Bangkok is still 2026-12-14 in UTC.
  const now = new Date("2026-12-14T18:30:00Z");
  const since = rangeStart("7d", now);
  // Today (Dec 15) plus the six days before: from Dec 9, 00:00 Bangkok = Dec 8, 17:00 UTC.
  assert.equal(since.toISOString(), "2026-12-08T17:00:00.000Z");
});

test("daily views cover every day of the window, zero-filled, keyed by Bangkok date", async () => {
  const now = new Date("2026-12-14T18:30:00Z"); // Dec 15 in Bangkok
  Object.assign(db, {
    $queryRaw: async () => [
      { day: "2026-12-15", views: 4 },
      { day: "2026-12-10", views: 2 },
    ],
  });
  const days = await dailyViews(rangeStart("7d", now), now);

  assert.deepEqual(
    days.map((d) => d.date),
    ["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"],
  );
  assert.equal(days.find((d) => d.date === "2026-12-15")?.views, 4);
  assert.equal(days.find((d) => d.date === "2026-12-11")?.views, 0);
});
