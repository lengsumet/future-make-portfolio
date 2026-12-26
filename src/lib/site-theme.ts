import { useSyncExternalStore } from "react";
import { FESTIVAL_IDS, type FestivalId } from "./festivals/calendar";
import { FESTIVAL_OFF_KEY, THEME_STORAGE_KEY } from "./site-theme-init";

/**
 * The site's colour theme. "naga" is unlocked from the About portrait, a
 * festival comes from the dates set at /admin/themes, and each recolours every
 * page through the tokens in globals.css and festivals.css. The source of truth
 * is the data-theme attribute on <html>, which themeInitScript sets before
 * first paint so a visitor never sees the caramel flash first.
 */
export type SiteTheme = "caramel" | "naga" | FestivalId;

const SWITCH_MS = 900;

const listeners = new Set<() => void>();
let switchTimer: ReturnType<typeof setTimeout> | undefined;

const asFestival = (value: string | undefined): FestivalId | null =>
  FESTIVAL_IDS.find((id) => id === value) ?? null;

function readTheme(): SiteTheme {
  const { theme } = document.documentElement.dataset;
  return theme === "naga" ? "naga" : (asFestival(theme) ?? "caramel");
}

const readFestival = () => asFestival(document.documentElement.dataset.festival);

/** Storage can be missing or refused (private mode): the theme still applies for this visit. */
function store(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing to do: see above.
  }
}

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Put a theme on the page; the colours cross-fade for one switch (.theme-switching). */
function apply(theme: SiteTheme): void {
  const html = document.documentElement;
  html.classList.add("theme-switching");
  clearTimeout(switchTimer);
  switchTimer = setTimeout(() => html.classList.remove("theme-switching"), SWITCH_MS);

  if (theme === "caramel") delete html.dataset.theme;
  else html.dataset.theme = theme;
  listeners.forEach((l) => l());
}

/** What shows without the naga form: today's festival, unless the visitor turned it off. */
function resting(): SiteTheme {
  const festival = readFestival();
  return festival && stored(FESTIVAL_OFF_KEY) !== festival ? festival : "caramel";
}

/** Enter or leave the naga form. */
export function setNagaForm(on: boolean): void {
  store(THEME_STORAGE_KEY, on ? "naga" : null);
  apply(on ? "naga" : resting());
}

/** The visitor turns today's festival theme on or off. */
export function setFestivalTheme(on: boolean): void {
  const festival = readFestival();
  if (!festival) return;
  store(FESTIVAL_OFF_KEY, on ? null : festival);
  if (on) store(THEME_STORAGE_KEY, null);
  apply(on ? festival : "caramel");
}

/** After the admin saves: this tab already ran the init script, so tell it what shows now. */
export function announceFestival(festival: FestivalId | null): void {
  const { dataset } = document.documentElement;
  if (festival) dataset.festival = festival;
  else delete dataset.festival;
  apply(readTheme() === "naga" ? "naga" : resting());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSiteTheme(): SiteTheme {
  return useSyncExternalStore(subscribe, readTheme, () => "caramel");
}

/** Today's festival, showing or not. */
export function useFestival(): FestivalId | null {
  return useSyncExternalStore(subscribe, readFestival, () => null);
}
