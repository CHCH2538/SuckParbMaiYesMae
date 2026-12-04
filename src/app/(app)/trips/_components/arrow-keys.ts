import type { KeyboardEvent } from "react";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Roving focus for a row of radios or tabs that are siblings: arrow keys move focus to the next or
 * previous one (wrapping) and return its index, so the caller selects it. Null for other keys.
 */
export function arrowTo(event: KeyboardEvent<HTMLElement>): number | null {
  const step = STEP[event.key];
  const items = event.currentTarget.parentElement?.children;
  if (!step || !items) return null;
  event.preventDefault();
  const list = Array.from(items) as HTMLElement[];
  const next = (list.indexOf(event.currentTarget) + step + list.length) % list.length;
  list[next]?.focus();
  return next;
}
