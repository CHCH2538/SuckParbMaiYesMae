// The Itinerary's rules the server shares with the screen (SUC-19). Pure. The screen's own helpers
// (days, labels, sheet links) are in the Itinerary UI's itinerary-order.ts, which uses these.

/** One Itinerary item as the screen gets it. */
export type ItineraryEntry = {
  itemId: string;
  /** "YYYY-MM-DD". */
  date: string;
  /** "HH:mm", 24-hour. Leave out for no time. */
  time?: string;
  title: string;
  note?: string;
  /** An http(s) link to a map. Anything else is never shown as a link. */
  mapUrl?: string;
};

export const TITLE_MAX = 80;
export const NOTE_MAX = 300;
export const MAP_URL_MAX = 2000;

/** Items swap places only with their neighbours that sort the same: the same day and the same time, or no time. */
export const sameSlot = (a: Pick<ItineraryEntry, "date" | "time">, b: Pick<ItineraryEntry, "date" | "time">) =>
  a.date === b.date && (a.time ?? "") === (b.time ?? "");

/**
 * The saved order after moving one item up or down among the items it can swap with. The same
 * list back when it can't move that way. `items` is in saved order.
 */
export function moveItem<T extends Pick<ItineraryEntry, "itemId" | "date" | "time">>(items: T[], itemId: string, direction: "up" | "down"): T[] {
  const from = items.findIndex((i) => i.itemId === itemId);
  if (from < 0) return items;
  const item = items[from]!;
  const step = direction === "up" ? -1 : 1;
  let to = from + step;
  while (to >= 0 && to < items.length && !sameSlot(items[to]!, item)) to += step;
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  next[from] = items[to]!;
  next[to] = item;
  return next;
}

/** True only for an http or https link with a host. */
export function isMapUrl(value: string): boolean {
  const text = value.trim();
  if (!text || text.length > MAP_URL_MAX) return false;
  try {
    const url = new URL(text);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.length > 0;
  } catch {
    return false;
  }
}
