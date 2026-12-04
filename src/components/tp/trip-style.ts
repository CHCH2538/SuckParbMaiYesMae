import type { CSSProperties } from "react";

import type { TripColors } from "@/lib/trip-theme";

export type { TripColors };

/** Sets a Trip's colours on a wrapper as --bg/--fg/--ac/--mg (utilities: bg-trip, text-on-trip...). */
export function tripStyle(colors: TripColors): CSSProperties {
  return { "--bg": colors.bg, "--fg": colors.fg, "--ac": colors.ac, "--mg": colors.mg } as CSSProperties;
}
