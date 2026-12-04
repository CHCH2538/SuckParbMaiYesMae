import type { CSSProperties } from "react";
import styles from "./my-trips.module.css";

/** Milliseconds between two tiles in the deal (my-trips.module.css multiplies --i by this). */
export const DEAL_STEP_MS = 40;
/** Tiles from this index on arrive with the last group, so the stagger never passes 200ms. */
export const DEAL_CAP = 5;

/**
 * Props for the tile at `index` in My Trips' reading order (across every phase section, the Create
 * trip tile included): the module class and its place in the deal as `--i`.
 */
export function dealt(index: number): { className: string | undefined; style: CSSProperties } {
  return {
    className: styles.dealt,
    style: { "--i": Math.min(Math.max(index, 0), DEAL_CAP) } as CSSProperties,
  };
}
