/**
 * Splitting a Pool expense equally (SUC-20, agreed with dev-lead 5 Dec 2026). The form's live
 * "คนละ ฿X" preview and the server's stored shares use this same function, so they always agree.
 * Pure: no react, next or server imports.
 */
import { assertSatang, type Satang } from "./money";

export type Share = { memberId: string; satang: Satang };

/**
 * Splits `total` equally across `memberIds`. Each Member gets `floor(total / n)` satang; the first
 * `total % n` Members, in the order given (pass Trip order), get 1 satang more. The shares always
 * add up to `total`.
 *
 * Throws a RangeError when there is nobody to split with, when the total is negative, or when a
 * memberId repeats (one Member, one share). Throws a TypeError when the total is not whole satang.
 */
export function splitEqually(total: Satang, memberIds: readonly string[]): Share[] {
  assertSatang(total);
  const n = memberIds.length;
  if (n === 0) throw new RangeError("splitEqually needs at least one Member");
  if (total < 0) throw new RangeError("splitEqually splits amounts of 0 or more");
  if (new Set(memberIds).size !== n) throw new RangeError("Each Member can have only one share");

  const base = Math.floor(total / n);
  const extra = total % n;
  return memberIds.map((memberId, index) => ({ memberId, satang: base + (index < extra ? 1 : 0) }));
}

/** The smallest and largest share: equal when the total divides evenly ("คนละ ฿X"), else 1 satang apart ("คนละ ฿X–฿Y"). */
export function shareRange(shares: readonly Share[]): { min: Satang; max: Satang } {
  if (shares.length === 0) throw new RangeError("shareRange needs at least one share");
  const amounts = shares.map((share) => share.satang);
  return { min: Math.min(...amounts), max: Math.max(...amounts) };
}
