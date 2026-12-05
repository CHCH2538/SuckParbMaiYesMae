/**
 * Which Payments count (SUC-56 M5). A voided payment stays on record (the Pool log shows it struck
 * through, the Change history says who voided it), but no total counts it: not a Balance, the Pool
 * wallet, a Collection's progress, the Settlement, a bot card or a celebration. This is the one rule;
 * every reader that sums payments goes through it.
 */

type Voidable = { voidedAt?: string | null };

/** Voided by the Money holder: on record, counted nowhere. Rows from before the column existed have none. */
export const isVoidedPayment = (payment: Voidable): boolean => Boolean(payment.voidedAt);

/** Money in: confirmed (a checked Slip, or recorded by hand) and not voided. */
export const isCountedPayment = (payment: Voidable & { status: "waiting" | "confirmed" }): boolean =>
  payment.status === "confirmed" && !isVoidedPayment(payment);

/**
 * What the Money holder may void: a payment recorded by hand that still counts. A Slip's payment is
 * not: its Slip stays confirmed and one Slip backs one payment, so it can't be saved twice.
 */
export const isVoidablePayment = (payment: Voidable & { status: "waiting" | "confirmed"; via: "manual" | "slip" }): boolean =>
  payment.via === "manual" && isCountedPayment(payment);
