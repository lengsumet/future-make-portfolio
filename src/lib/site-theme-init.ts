// Kept apart from site-theme.ts: the root layout is a Server Component and
// cannot import a module that uses React hooks.
import { FESTIVAL_IDS, bangkokDate, plannedWindows, type ThemeSettings } from "./festivals/calendar";

export const THEME_STORAGE_KEY = "site-theme";
/** Holds the festival the visitor switched off, so the next one still shows. */
export const FESTIVAL_OFF_KEY = "festival-off";

/**
 * Inlined in <head> so the theme applies before first paint; must stay small
 * and must not throw. Pages are static, so the date is checked here, in the
 * browser, against the planned dates, and not when the page was built.
 *
 * Order: ?theme=<festival> (the admin's preview, for that load only), then the
 * naga form the visitor unlocked, then today's festival unless they turned it
 * off. data-festival is today's festival whether or not it is showing.
 */
export function themeInitScript(settings: ThemeSettings, today: string = bangkokDate()): string {
  const pinned = settings.mode === "auto" || settings.mode === "off" ? null : settings.mode;
  const windows = plannedWindows(settings, today).map((w) => [w.id, w.start, w.end]);
  return `try{(function(){var h=document.documentElement.dataset,f=${JSON.stringify(pinned)},w=${JSON.stringify(windows)},d=new Date(Date.now()+252e5).toISOString().slice(0,10),q=new URLSearchParams(location.search).get("theme"),n,o;
for(var i=0;!f&&i<w.length;i++)if(w[i][1]<=d&&d<=w[i][2])f=w[i][0];
if(${JSON.stringify(FESTIVAL_IDS)}.indexOf(q)>=0){h.festival=h.theme=q;return}
try{n=localStorage.getItem("${THEME_STORAGE_KEY}")==="naga";o=localStorage.getItem("${FESTIVAL_OFF_KEY}")}catch(e){}
if(f)h.festival=f;
if(n)h.theme="naga";else if(f&&o!==f)h.theme=f})()}catch(e){}`;
}
