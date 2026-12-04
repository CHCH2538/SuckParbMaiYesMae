/**
 * Money rules (docs/architecture: Money rule). Money is an integer number of satang everywhere:
 * storage, domain and props (1 baht = 100 satang). Only display divides by 100.
 * Pure: no react, next or server imports.
 */

/** An amount in integer satang (฿10,000 is 1000000). */
export type Satang = number;

/** A true minus sign, never a hyphen. */
export const MINUS = "−";

/** True for a safe integer: the only valid amount of satang. */
export function isSatang(value: number): value is Satang {
  return Number.isSafeInteger(value);
}

/** Throws a TypeError unless the value is a whole number of satang. */
export function assertSatang(value: number): asserts value is Satang {
  if (!isSatang(value)) throw new TypeError(`Amounts are whole satang; got ${value}`);
}

export type FormatBahtOptions = {
  /** Show + on positive amounts (money in, being owed). */
  plus?: boolean;
};

/**
 * The sign and the digits of an amount, for layouts that style the ฿ apart (<Amount>).
 * Whole baht show no decimals (10,000); an amount with satang shows two (10,000.50, as on a Slip).
 */
export function bahtParts(satang: Satang, { plus = false }: FormatBahtOptions = {}): { sign: string; digits: string } {
  assertSatang(satang);
  const sign = satang < 0 ? MINUS : plus && satang > 0 ? "+" : "";
  const abs = Math.abs(satang);
  const baht = Math.trunc(abs / 100);
  const rest = abs % 100;
  const digits = baht.toLocaleString("en-US") + (rest ? `.${String(rest).padStart(2, "0")}` : "");
  return { sign, digits };
}

/** `฿10,000`, `−฿770`, `+฿1,200`, `฿10,000.50`, from integer satang: baht sign first, comma thousands. */
export function formatBaht(satang: Satang, options: FormatBahtOptions = {}): string {
  const { sign, digits } = bahtParts(satang, options);
  return `${sign}฿${digits}`;
}
