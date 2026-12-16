"use client";

import React from "react";
import { Panel } from "@/components/admin/AdminKit";
import type { AnalyticsSummary } from "@/types/analytics";

/**
 * Where visitors are: top countries and cities for the selected window, and
 * the latest located page views. Locations come from Vercel's edge, city
 * level at most; see geoFrom in lib/request.
 */

const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;

/** "TH" → "🇹🇭". Regional-indicator letters; an unknown code shows as plain letters. */
const flag = (code: string) =>
  /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🌐";

const countryName = (code: string) => {
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
};

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

function Bars({
  rows,
  empty,
}: {
  rows: { key: string; label: React.ReactNode; sub?: string; visitors: number; views: number }[];
  empty: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm" style={{ color: "var(--text-3)" }}>
        {empty}
      </p>
    );
  }
  return (
    <ol className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate" style={{ color: "var(--text-1)" }}>
              {r.label}
              {r.sub && (
                <span className="ml-1.5 text-xs" style={{ color: "var(--text-3)" }}>
                  {r.sub}
                </span>
              )}
            </span>
            <span className="shrink-0 font-mono text-xs tabular-nums" style={{ color: "var(--text-2)" }}>
              {r.visitors.toLocaleString()}{" "}
              <span style={{ color: "var(--text-4)" }}>
                {r.visitors === 1 ? "visitor" : "visitors"} · {r.views.toLocaleString()} {r.views === 1 ? "view" : "views"}
              </span>
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
            <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(r.visitors / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function VisitorLocations({ summary }: { summary: AnalyticsSummary }) {
  const { countries, cities, unknownViews } = summary.locations;
  const none = "No located visits in this window yet.";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel
          title="Countries"
          aside={
            unknownViews > 0 ? (
              <span className="text-xs" style={{ color: "var(--text-4)" }} title="Recorded before locations were collected, or from a local run">
                +{unknownViews.toLocaleString()} views without a location
              </span>
            ) : undefined
          }
        >
          <Bars
            empty={none}
            rows={countries.map((c) => ({
              key: c.country,
              label: (
                <>
                  <span aria-hidden="true" className="mr-2">{flag(c.country)}</span>
                  {countryName(c.country)}
                </>
              ),
              visitors: c.visitors,
              views: c.views,
            }))}
          />
        </Panel>
        <Panel title="Cities">
          <Bars
            empty={none}
            rows={cities.map((c) => ({
              key: `${c.country}-${c.city}`,
              label: (
                <>
                  <span aria-hidden="true" className="mr-2">{flag(c.country)}</span>
                  {c.city}
                </>
              ),
              sub: countryName(c.country),
              visitors: c.visitors,
              views: c.views,
            }))}
          />
        </Panel>
      </div>

      <Panel title="Recent visitors" bodyClassName="p-0">
        {summary.recentVisits.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm" style={{ color: "var(--text-3)" }}>
            {none}
          </p>
        ) : (
          <ul>
            {summary.recentVisits.map((v, i) => (
              <li
                key={`${v.sessionId}-${v.createdAt}-${i}`}
                className="flex items-center gap-3 border-t border-[var(--border)] px-6 py-3 text-sm first:border-t-0"
              >
                <span aria-hidden="true">{v.country ? flag(v.country) : "🌐"}</span>
                <span className="min-w-0 flex-1 truncate" style={{ color: "var(--text-1)" }}>
                  {[v.city, v.country ? countryName(v.country) : null].filter(Boolean).join(", ")}
                </span>
                <span className="hidden min-w-0 max-w-[45%] truncate font-mono text-xs sm:inline" style={{ color: "var(--text-2)" }}>
                  {v.page}
                </span>
                <time className="shrink-0 font-mono text-xs" dateTime={v.createdAt} style={{ color: "var(--text-3)" }}>
                  {ago(v.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
