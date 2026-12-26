import { useSyncExternalStore } from "react";
import { FESTIVAL_IDS, type FestivalId } from "./festivals/calendar";
import { THEME_STORAGE_KEY } from "./site-theme-init";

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
function rememberNaga(on: boolean): void {
  try {
    if (on) localStorage.setItem(THEME_STORAGE_KEY, "naga");
    else localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Nothing to do: see above.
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

/** What shows without the naga form. */
const resting = (): SiteTheme => readFestival() ?? "caramel";

/** Enter or leave the naga form. */
export function setNagaForm(on: boolean): void {
  rememberNaga(on);
  apply(on ? "naga" : resting());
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

/** The festival on the page now, or null in the normal theme and the naga form. */
export function useShownFestival(): FestivalId | null {
  return asFestival(useSiteTheme());
}
