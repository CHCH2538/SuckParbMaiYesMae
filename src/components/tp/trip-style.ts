import type { CSSProperties } from "react";
import { resolveTripColors, type TripThemeKey } from "@/domain/trip-theme";

/** A stored Trip colour key: a theme id ("mint") or a mixer key ("mix-200-sod"). Never a raw colour. */
export type TripThemeProp = TripThemeKey | (string & {});

/**
 * Sets a Trip's colours on a wrapper as --bg/--fg/--ac/--mg (utilities: bg-trip, text-on-trip...).
 * Takes a palette key and resolves it in code; unknown keys fall back to tomato.
 */
export function tripStyle(theme: TripThemeProp): CSSProperties {
  const c = resolveTripColors(theme);
  return { "--bg": c.bg, "--fg": c.fg, "--ac": c.ac, "--mg": c.mg } as CSSProperties;
}
