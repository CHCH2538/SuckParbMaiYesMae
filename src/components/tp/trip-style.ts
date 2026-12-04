import type { CSSProperties } from "react";

/** A Trip's four colours: field, text on it, accent discs and button shadow, the giant code. */
export type TripColors = {
  bg: string;
  fg: string;
  ac: string;
  mg: string;
};

/** Sets a Trip's colours on a wrapper as --bg/--fg/--ac/--mg (utilities: bg-trip, text-on-trip...). */
export function tripStyle(colors: TripColors): CSSProperties {
  return { "--bg": colors.bg, "--fg": colors.fg, "--ac": colors.ac, "--mg": colors.mg } as CSSProperties;
}
