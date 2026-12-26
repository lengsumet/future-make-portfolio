"use client";

import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { FESTIVALS, type FestivalId } from "@/lib/festivals/calendar";
import { ART } from "./art";

const SWAGS = 16; // 16 x 160 px covers a 2560 px screen
const BITS_COUNT = 26;

/*
  Spread by the golden ratio rather than at random, so the pieces never bunch
  up and a re-render never moves them. Negative delays start the page with
  pieces already on their way.
*/
const BITS = Array.from({ length: BITS_COUNT }, (_, i) => {
  const seconds = 13 + ((i * 7) % 12);
  return { left: (i * 61.8) % 100, size: 12 + ((i * 5) % 11), seconds, delay: -((i * 0.414) % 1) * seconds, drift: (i % 2 ? 1 : -1) * (18 + ((i * 9) % 34)) };
});

function Ground({ id, className }: { id: FestivalId; className: string }) {
  return (
    <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className={`festival-ground ${className}`} aria-hidden="true">
      {ART[id].ground.map((g, i) => <path key={i} d={g.d} fill={g.fill} />)}
    </svg>
  );
}

/**
 * Everything a festival adds to the page besides its colours. All of it sits
 * behind the content and takes no clicks. Loaded only while a festival shows
 * (FestivalDecor), so the drawings cost nothing the rest of the year.
 */
export default function FestivalScene({ id }: { id: FestivalId }) {
  const art = ART[id];
  const page = usePathname() === "/" ? "home" : "inner";
  return (
    <>
      <div className="festival-scene" data-page={page} aria-hidden="true">
        {art.sky && <svg viewBox="0 0 200 200" className="festival-sky">{art.sky}</svg>}
        <Ground id={id} className="festival-ground-hero" />
        <svg viewBox="0 0 360 460" className="festival-side left-0">{art.left}</svg>
        <svg viewBox="0 0 360 460" className="festival-side right-0">{art.right}</svg>
      </div>

      <div className="festival-garland" aria-hidden="true">
        {Array.from({ length: SWAGS }, (_, i) => <svg key={i} viewBox="0 0 160 130">{art.swag(i)}</svg>)}
      </div>

      <div className="festival-bits" data-motion={art.rise ? "rise" : "fall"} aria-hidden="true">
        {BITS.map((b, i) => {
          const bit = art.bits[i % art.bits.length];
          const size = bit.big ? b.size * 1.7 : b.size;
          return (
            <svg
              key={i}
              viewBox="0 0 24 24"
              width={size}
              height={size}
              className="festival-bit"
              style={{ color: bit.color, left: `${b.left}%`, animationDuration: `${b.seconds}s`, animationDelay: `${b.delay}s`, "--drift": `${b.drift}px`, "--turn": `${art.turn}deg` } as CSSProperties}
              {...(bit.line ? { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" } : { fill: "currentColor", fillRule: "evenodd" })}
            >
              <path d={bit.path} />
            </svg>
          );
        })}
      </div>

      <Ground id={id} className="festival-ground-foot" />
      <p className="festival-greeting">{FESTIVALS[id].greeting}</p>
    </>
  );
}
