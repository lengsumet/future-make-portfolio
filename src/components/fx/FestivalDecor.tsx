"use client";

import type { CSSProperties } from "react";
import { FESTIVALS, type FestivalId } from "@/lib/festivals/calendar";
import { setFestivalTheme, useFestival, useSiteTheme } from "@/lib/site-theme";

/** One small shape per festival, on a 24-unit square. */
const SHAPES: Record<FestivalId, { path: string; line?: boolean; rise?: boolean; turn: number }> = {
  // snowflake
  christmas: { path: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5", line: true, turn: 120 },
  // four-point spark
  newyear: { path: "M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11 7-1 10-4 11-11Z", turn: 90 },
  // gold coin with a square hole
  "chinese-newyear": { path: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM9 9h6v6H9Z", turn: 160 },
  valentine: { path: "M12 21S4 15.7 4 10a4.4 4.4 0 0 1 8-2.6A4.4 4.4 0 0 1 20 10c0 5.7-8 11-8 11Z", rise: true, turn: 0 },
  // drop of water
  songkran: { path: "M12 2s7 8.5 7 13a7 7 0 0 1-14 0c0-4.5 7-13 7-13Z", turn: 0 },
  // sky lantern
  loykrathong: { path: "M7.5 3h9L19 15l-3 5H8l-3-5Z", rise: true, turn: 0 },
  // bat
  halloween: { path: "M1 9c3-2 6-1 7 2 1 0 1.5-2 2-4l2 2 2-2c.5 2 1 4 2 4 1-3 4-4 7-2-2 1-2.5 3-2.5 5-2-1-4-.5-5 1.500L12 19l-1.5-3.500c-1-2-3-2.5-5-1.5 0-2-.5-4-4.5-5Z", rise: true, turn: 0 },
};

const COUNT = 16;

/*
  Spread by the golden ratio rather than at random, so the pieces never bunch
  up and a re-render never moves them. Negative delays start the page with
  pieces already on their way.
*/
const BITS = Array.from({ length: COUNT }, (_, i) => {
  const seconds = 14 + ((i * 7) % 11);
  return { left: (i * 61.8) % 100, size: 13 + ((i * 5) % 13), seconds, delay: -((i * 0.414) % 1) * seconds, drift: (i % 2 ? 1 : -1) * (14 + ((i * 9) % 26)) };
});

/**
 * Today's festival: a scatter of small shapes over the page, and the greeting,
 * which is also the switch that turns the theme off. Nothing renders out of
 * season, or until the browser has said which festival it is.
 */
export default function FestivalDecor() {
  const theme = useSiteTheme();
  const festival = useFestival();
  if (!festival) return null;

  const on = theme === festival;
  const { name, greeting } = FESTIVALS[festival];
  const shape = SHAPES[festival];

  return (
    <>
      {on && (
        <div className="festival-decor" data-motion={shape.rise ? "rise" : "fall"} aria-hidden="true">
          {BITS.map((b, i) => (
            <svg
              key={i}
              viewBox="0 0 24 24"
              width={b.size}
              height={b.size}
              className="festival-bit"
              style={{ left: `${b.left}%`, animationDuration: `${b.seconds}s`, animationDelay: `${b.delay}s`, "--drift": `${b.drift}px`, "--turn": `${shape.turn}deg` } as CSSProperties}
              {...(shape.line ? { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" } : { fill: "currentColor", fillRule: "evenodd" })}
            >
              <path d={shape.path} />
            </svg>
          ))}
        </div>
      )}
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${name} theme`}
        title={on ? "Turn this theme off" : "Turn this theme on"}
        onClick={() => setFestivalTheme(!on)}
        className="absolute left-4 top-3 z-40 inline-flex items-center gap-2 rounded-full! border border-[var(--border-mid)] bg-[rgb(var(--surface-rgb)/0.72)] px-3 py-1.5 text-xs text-[var(--text-2)] backdrop-blur transition-colors hover:text-[var(--text-1)] md:top-5"
      >
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" className="text-[var(--accent-3)]" {...(shape.line ? { fill: "none", stroke: "currentColor", strokeWidth: 2 } : { fill: "currentColor", fillRule: "evenodd" })}>
          <path d={shape.path} />
        </svg>
        {on ? greeting : `${name} theme`}
        <span className="font-mono text-2xs text-[var(--text-3)]" aria-hidden="true">{on ? "✕" : "off"}</span>
      </button>
    </>
  );
}
