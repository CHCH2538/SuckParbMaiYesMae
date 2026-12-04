import type { AdvanceRepaymentEntry } from "@/server/data/pool-log";
import type { AdvancePaybackEntry } from "../pool-log/_components/types";

/** An Advance's detail (SUC-22). `from` sends its Back to where the person came from. */
export const advanceHref = (tripId: string, advanceId: string, from?: "home" | "approvals" | "pool-log") =>
  `/trips/${encodeURIComponent(tripId)}/advances/${encodeURIComponent(advanceId)}${from ? `?from=${from}` : ""}`;

/**
 * The data layer's early Advance repayment as the Pool log row the UI draws: money out, opening the
 * Advance. How it was paid back isn't stored yet, so the row leaves it out.
 */
export function advancePaybackEntry(entry: AdvanceRepaymentEntry, href: string): AdvancePaybackEntry {
  return {
    kind: "advancePayback",
    entryId: entry.entryId,
    at: entry.at,
    satang: entry.satang,
    advanceId: entry.expenseId,
    member: entry.member,
    title: entry.title,
    isEdited: entry.isEdited,
    href,
  };
}
