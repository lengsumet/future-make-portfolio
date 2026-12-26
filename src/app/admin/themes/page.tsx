"use client";

import React, { useEffect, useState } from "react";
import { FaExternalLinkAlt } from "react-icons/fa";
import { LoadingRegion, SkeletonTable } from "@/components/ui/Skeleton";
import { PageHeader, Panel, StatusPill } from "@/components/admin/AdminKit";
import {
  FESTIVALS,
  FESTIVAL_IDS,
  MAX_OFFSET_DAYS,
  addDays,
  daysBetween,
  nextWindow,
  type FestivalId,
  type ThemeSettings,
} from "@/lib/festivals/calendar";
import { announceFestival } from "@/lib/site-theme";

interface ThemesResponse {
  settings: ThemeSettings;
  today: string;
  showing: FestivalId | null;
  /** On save only: false when the pages could not be rebuilt. */
  refreshed?: boolean;
}

/** One festival as edited: real dates for its next showing. `day` is null once its date table has run out. */
interface Row {
  id: FestivalId;
  enabled: boolean;
  day: string | null;
  start: string;
  end: string;
}

const field =
  "w-full rounded-xl border border-[var(--border-strong-visible)] bg-[var(--surface-2)] px-3.5 py-2 text-sm text-[var(--text-1)] [color-scheme:dark] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 disabled:opacity-50";
const labelCls = "mb-1.5 block font-mono text-2xs uppercase tracking-[0.12em] text-[var(--text-3)]";
const pill =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full! border border-[var(--border-mid)] px-3 py-1.5 text-xs text-[var(--text-2)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-bg)] hover:text-[var(--text-1)] disabled:opacity-50";

const dayMonth = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function toRow(id: FestivalId, settings: ThemeSettings, today: string): Row {
  const schedule = settings.festivals[id];
  const next = nextWindow(id, schedule, today);
  return { id, enabled: schedule.enabled, day: next?.day ?? null, start: next?.start ?? "", end: next?.end ?? "" };
}

/** Every festival, the next to show first. */
const toRows = (settings: ThemeSettings, today: string) =>
  FESTIVAL_IDS.map((id) => toRow(id, settings, today)).sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999"));

function rowProblem(row: Row): string | null {
  if (!row.day) return null;
  if (!row.start || !row.end) return "Choose a start and an end date.";
  if (row.start > row.end) return "The end date is before the start date.";
  const far = [row.start, row.end].some((d) => Math.abs(daysBetween(row.day!, d)) > MAX_OFFSET_DAYS);
  return far ? `Keep both dates within ${MAX_OFFSET_DAYS} days of ${dayMonth(row.day)}. To show it now, use "Showing" above.` : null;
}

export default function AdminThemesPage() {
  const [saved, setSaved] = useState<ThemesResponse | null>(null);
  const [mode, setMode] = useState<ThemeSettings["mode"]>("auto");
  const [rows, setRows] = useState<Row[]>([]);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const take = (r: ThemesResponse) => {
    setSaved(r);
    setMode(r.settings.mode);
    setRows(toRows(r.settings, r.today));
  };

  useEffect(() => {
    fetch("/api/admin/themes", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        take(await r.json());
      })
      .catch((err) => setLoadError(`Could not load the themes (${err instanceof Error ? err.message : "network error"}).`));
  }, []);

  const change = (id: FestivalId, patch: Partial<Row>) => {
    setMessage(null);
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const resetDates = (row: Row) => {
    if (!row.day) return;
    change(row.id, { start: addDays(row.day, FESTIVALS[row.id].start), end: addDays(row.day, FESTIVALS[row.id].end) });
  };

  const invalid = rows.some((r) => rowProblem(r));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saved || invalid) return;
    setSaving(true);
    setMessage(null);
    const festivals = { ...saved.settings.festivals };
    for (const r of rows) {
      festivals[r.id] = r.day
        ? { enabled: r.enabled, start: daysBetween(r.day, r.start), end: daysBetween(r.day, r.end) }
        : { ...festivals[r.id], enabled: r.enabled };
    }
    try {
      const res = await fetch("/api/admin/themes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, festivals }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) throw new Error(body?.error ?? `HTTP ${res.status}`);
      take(body);
      announceFestival(body.showing);
      setMessage(
        body.refreshed === false
          ? { ok: false, text: "Saved, but the pages were not refreshed. Save again, or it applies at the next deploy." }
          : { ok: true, text: "Saved. Visitors see it the next time they open a page." },
      );
    } catch (err) {
      setMessage({ ok: false, text: `Not saved: ${err instanceof Error ? err.message : "network error"}` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="06 — Seasons"
        title="Themes"
        description={
          saved && (
            <>
              Showing today:{" "}
              <span style={{ color: "var(--text-1)" }}>{saved.showing ? FESTIVALS[saved.showing].name : "the normal theme"}</span>
            </>
          )
        }
      />

      {loadError ? (
        <Panel><p role="alert" className="text-sm text-red-300">{loadError}</p></Panel>
      ) : !saved ? (
        <LoadingRegion label="Loading themes"><Panel bodyClassName=""><SkeletonTable rows={7} cols={4} /></Panel></LoadingRegion>
      ) : (
        <form onSubmit={save} noValidate className="space-y-6">
          <Panel>
            <div className="grid gap-4 md:grid-cols-[minmax(0,20rem)_1fr] md:items-end">
              <div>
                <label htmlFor="theme-mode" className={labelCls}>Showing</label>
                <select
                  id="theme-mode"
                  className={field}
                  value={mode}
                  onChange={(e) => {
                    setMessage(null);
                    setMode(e.target.value as ThemeSettings["mode"]);
                  }}
                >
                  <option value="auto">By date (below)</option>
                  <option value="off">No festival theme</option>
                  <optgroup label="From now until I change it">
                    {FESTIVAL_IDS.map((id) => <option key={id} value={id}>{FESTIVALS[id].name}</option>)}
                  </optgroup>
                </select>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-3)]">
                {mode === "auto"
                  ? "Dates are in Thai time and repeat every year; the festivals that follow the moon move by themselves. If two overlap, the one that starts later shows."
                  : "The dates below are kept, but not used until this is set back to By date."}
              </p>
            </div>
          </Panel>

          <ul className="space-y-3">
            {rows.map((row) => {
              const f = FESTIVALS[row.id];
              const problem = rowProblem(row);
              const showing = saved.showing === row.id;
              return (
                <li key={row.id} className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
                  <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_10.5rem_10.5rem_auto] lg:items-end">
                    <div className="flex min-w-0 items-center gap-4 lg:self-center">
                      <span
                        data-theme={row.id}
                        className="theme-swatch flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-mid)] bg-[var(--background)]"
                        aria-hidden="true"
                      >
                        <span className="h-5 w-5 rounded-full bg-gradient-to-br from-[var(--accent-3)] via-[var(--accent)] to-[var(--accent-2)]" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-medium text-[var(--text-1)]">{f.name}</h2>
                          <span className="text-xs text-[var(--text-3)]" lang="th">{f.thaiName}</span>
                          {showing && <StatusPill status="showing" tone="positive" />}
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-3)]">
                          {row.day ? `Festival day ${dayMonth(row.day)}` : "No date for the next one yet: add it in src/lib/festivals/calendar.ts"}
                        </p>
                      </div>
                    </div>
                    <div>
                      <label htmlFor={`${row.id}-start`} className={labelCls}>Starts</label>
                      <input id={`${row.id}-start`} type="date" className={field} disabled={!row.day} value={row.start} aria-describedby={problem ? `${row.id}-problem` : undefined} onChange={(e) => change(row.id, { start: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`${row.id}-end`} className={labelCls}>Ends</label>
                      <input id={`${row.id}-end`} type="date" className={field} disabled={!row.day} value={row.end} aria-describedby={problem ? `${row.id}-problem` : undefined} onChange={(e) => change(row.id, { end: e.target.value })} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:pb-0.5">
                      <label className={`${pill} cursor-pointer`}>
                        <input type="checkbox" checked={row.enabled} onChange={(e) => change(row.id, { enabled: e.target.checked })} className="h-3.5 w-3.5 accent-[var(--accent)]" aria-label={`Use the ${f.name} theme`} />
                        {row.enabled ? "On" : "Off"}
                      </label>
                      <button type="button" className={pill} disabled={!row.day} onClick={() => resetDates(row)} aria-label={`Reset the ${f.name} dates`}>Reset</button>
                      <a className={pill} href={`/?theme=${row.id}`} target="_blank" rel="noreferrer" aria-label={`Preview the ${f.name} theme (opens in a new tab)`}>
                        Preview <FaExternalLinkAlt size={9} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                  {problem && <p id={`${row.id}-problem`} role="alert" className="mt-3 text-xs text-red-300">{problem}</p>}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={saving || invalid}
              className="rounded-full! bg-[var(--accent-3)] px-6 py-2.5 text-sm font-medium text-[var(--background)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <p role="status" className={`text-sm ${message && !message.ok ? "text-red-300" : "text-[var(--text-2)]"}`}>{message?.text}</p>
          </div>
        </form>
      )}
    </div>
  );
}
