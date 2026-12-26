import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { themeInitScript } from "@/lib/site-theme-init";
import { DEFAULT_SETTINGS, FESTIVAL_IDS, addDays, bangkokDate, festivalOn, nextWindow, type ThemeSettings } from "./calendar";
import { parseStoredSettings, themeSettingsSchema } from "./schema";

const withSchedule = (id: (typeof FESTIVAL_IDS)[number], patch: object, mode: ThemeSettings["mode"] = "auto"): ThemeSettings => ({
  mode,
  festivals: { ...DEFAULT_SETTINGS.festivals, [id]: { ...DEFAULT_SETTINGS.festivals[id], ...patch } },
});

/** Run the real inline script as a browser would, at noon in Thailand on `date`. */
function run(script: string, date: string, { search = "", storage = {} as Record<string, string> | null } = {}) {
  const dataset: Record<string, string> = {};
  const now = Date.parse(`${date}T05:00:00Z`);
  vm.runInNewContext(script, {
    document: { documentElement: { dataset } },
    location: { search },
    URLSearchParams,
    Date: class extends Date {
      constructor(value?: number) { super(value ?? now); }
      static now() { return now; }
    },
    get localStorage() {
      if (!storage) throw new Error("denied");
      return { getItem: (k: string) => storage[k] ?? null };
    },
  });
  return { ...dataset };
}

test("the browser script and festivalOn choose the same theme on every day of two years", () => {
  const built = "2026-12-26";
  const script = themeInitScript(DEFAULT_SETTINGS, built);
  const seen = new Set<string>();
  for (let i = 0; i < 730; i++) {
    const date = addDays(built, i);
    const expected = festivalOn(DEFAULT_SETTINGS, date);
    assert.equal(run(script, date).theme ?? null, expected, date);
    if (expected) seen.add(expected);
  }
  assert.deepEqual([...seen].sort(), [...FESTIVAL_IDS].sort());
});

test("default dates: first and last day show, the days around them do not", () => {
  const on = (d: string) => festivalOn(DEFAULT_SETTINGS, d);
  assert.deepEqual(["2027-04-09", "2027-04-10", "2027-04-16", "2027-04-17"].map(on), [null, "songkran", "songkran", null]);
  assert.deepEqual(["2027-02-01", "2027-02-02", "2027-02-09", "2027-02-10"].map(on), [null, "chinese-newyear", "chinese-newyear", null]);
  assert.deepEqual(["2026-12-26", "2026-12-27", "2027-01-05", "2027-01-06"].map(on), ["christmas", "newyear", "newyear", null]);
});

test("a chosen date repeats every year and follows a festival that moves", () => {
  const settings = withSchedule("chinese-newyear", { start: -10, end: 0 });
  assert.equal(nextWindow("chinese-newyear", settings.festivals["chinese-newyear"], "2027-01-01")?.start, "2027-01-27");
  assert.equal(nextWindow("chinese-newyear", settings.festivals["chinese-newyear"], "2027-02-07")?.start, "2028-01-16");
});

test("overlap: the festival that starts later shows, and the longer one comes back after it", () => {
  const settings = withSchedule("chinese-newyear", { start: -4, end: 20 });
  assert.deepEqual(["2027-02-10", "2027-02-12", "2027-02-15"].map((d) => festivalOn(settings, d)), ["chinese-newyear", "valentine", "chinese-newyear"]);
  assert.equal(run(themeInitScript(settings, "2027-01-01"), "2027-02-12").theme, "valentine");
});

test("off, one theme until changed, and a festival switched off", () => {
  assert.deepEqual(run(themeInitScript({ ...DEFAULT_SETTINGS, mode: "off" }, "2026-12-01"), "2026-12-20"), {});
  assert.equal(run(themeInitScript({ ...DEFAULT_SETTINGS, mode: "songkran" }, "2026-12-01"), "2030-08-01").theme, "songkran");
  assert.equal(festivalOn(withSchedule("christmas", { enabled: false }), "2026-12-25"), null);
});

test("the visitor's naga form wins, a festival cannot be turned off, preview ignores both", () => {
  const script = themeInitScript(DEFAULT_SETTINGS, "2026-12-01");
  assert.deepEqual(run(script, "2026-12-25", { storage: { "site-theme": "naga" } }), { festival: "christmas", theme: "naga" });
  // Left behind by the first version, which had a switch for visitors.
  assert.equal(run(script, "2026-12-25", { storage: { "festival-off": "christmas" } }).theme, "christmas");
  assert.equal(run(script, "2026-08-01", { search: "?theme=halloween", storage: { "site-theme": "naga" } }).theme, "halloween");
  assert.deepEqual(run(script, "2026-08-01", { search: "?theme=%3Cscript%3E" }), {});
  assert.equal(run(script, "2026-12-25", { storage: null }).theme, "christmas", "storage refused");
});

test("the date turns at midnight in Thailand", () => {
  assert.equal(bangkokDate(Date.parse("2027-04-09T16:59:59Z")), "2027-04-09");
  assert.equal(bangkokDate(Date.parse("2027-04-09T17:00:00Z")), "2027-04-10");
});

test("stored settings: a festival added later takes its default, nonsense is refused", () => {
  const { halloween, ...older } = DEFAULT_SETTINGS.festivals;
  assert.deepEqual(parseStoredSettings({ mode: "auto", festivals: older })?.festivals.halloween, halloween);
  assert.equal(parseStoredSettings({ mode: "easter", festivals: {} }), null);
  assert.equal(parseStoredSettings("x"), null);
  assert.equal(themeSettingsSchema.safeParse(withSchedule("songkran", { start: 5, end: -5 })).success, false);
  assert.equal(themeSettingsSchema.safeParse(withSchedule("songkran", { start: -400 })).success, false);
  assert.equal(themeSettingsSchema.safeParse({ mode: "auto", festivals: older }).success, false);
});

test("every palette is readable: WCAG AA for text and for dark text on the accent", () => {
  const css = readFileSync("src/app/festivals.css", "utf8");
  const lum = (rgb: number[]) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number[], b: number[]) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const TEXT_3 = Number(css.match(/--text-3:\s*rgb\(var\(--cream-rgb\) \/ ([\d.]+)\)/)![1]);
  for (const id of FESTIVAL_IDS) {
    const block = css.match(new RegExp(`\\[data-theme="${id}"\\] \\{([^}]+)\\}`))?.[1];
    assert.ok(block, `${id} has a palette`);
    const rgb = (name: string) => block.match(new RegExp(`--${name}:\\s*(\\d+) (\\d+) (\\d+)`))!.slice(1).map(Number);
    const [bg, surface, cream, accent, accent3] = ["bg-rgb", "surface-rgb", "cream-rgb", "accent-rgb", "accent-3-rgb"].map(rgb);
    const faint = cream.map((c, i) => c * TEXT_3 + surface[i] * (1 - TEXT_3)); // --text-3 on a card
    for (const [what, a, b] of [["accent on page", accent, bg], ["accent-3 on card", accent3, surface], ["text-3 on card", faint, surface]] as const) {
      assert.ok(ratio(a, b) >= 4.5, `${id}: ${what} is ${ratio(a, b).toFixed(2)}`);
    }
  }
});
