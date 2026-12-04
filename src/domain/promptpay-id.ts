/**
 * A Money holder's PromptPay ID: the mobile number or national ID their bank account is linked to
 * (design S03: "เบอร์มือถือหรือเลขบัตรประชาชนที่ผูกพร้อมเพย์"). Used to build the PromptPay QR (SUC-11).
 */

/**
 * "ewallet" (SUC-48): a 15-digit PromptPay e-Wallet ID (Thai QR tag 29, sub-tag 03). It only ever comes
 * from the Money holder's own uploaded QR, never typed: parsePromptPayId refuses it.
 */
export type PromptPayId = { kind: "phone" | "national-id" | "ewallet"; value: string };

/** Thai mobile numbers: 10 digits starting 06, 08 or 09. */
const PHONE = /^0[689]\d{8}$/;

function hasValidCheckDigit(id: string): boolean {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(id[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(id[12]);
}

/** The normalized ID, or null when the input is neither a Thai mobile number nor a valid national ID. */
export function parsePromptPayId(input: string): PromptPayId | null {
  const digits = input.replace(/[\s-]/g, "");
  if (PHONE.test(digits)) return { kind: "phone", value: digits };
  if (/^\d{13}$/.test(digits) && hasValidCheckDigit(digits)) return { kind: "national-id", value: digits };
  return null;
}

/** An e-Wallet ID: exactly 15 digits (Thai QR Payment, tag 29 sub-tag 03). */
const EWALLET = /^\d{15}$/;

/** An e-Wallet ID read from a QR's sub-tag 03, or null. */
export function parseEwalletId(digits: string): PromptPayId | null {
  return EWALLET.test(digits) ? { kind: "ewallet", value: digits } : null;
}

/**
 * A PromptPay ID as the database keeps it (digits only): a mobile number, a national ID, or an e-Wallet
 * ID that came from an uploaded QR. Typed entry uses parsePromptPayId, which takes no e-Wallet ID.
 */
export function parseStoredPromptPayId(stored: string): PromptPayId | null {
  return parsePromptPayId(stored) ?? parseEwalletId(stored);
}

/**
 * A PromptPay ID with all but its last 4 digits hidden: the only form of another person's ID that may
 * reach the browser. Branded, so a raw ID string can't be passed where a masked one is expected.
 */
export type MaskedPromptPayId = string & { readonly __brand: "MaskedPromptPayId" };

/**
 * How a PromptPay ID is shown once entered: only the last 4 digits ("xxx-xxx-5678",
 * "x-xxxx-xxxx0-70-8", e-Wallet "xxx-xxxx-xxxx-4321").
 */
export function maskPromptPayId(id: PromptPayId): MaskedPromptPayId {
  const masked = "x".repeat(id.value.length - 4) + id.value.slice(-4);
  if (id.kind === "phone") return `${masked.slice(0, 3)}-${masked.slice(3, 6)}-${masked.slice(6)}` as MaskedPromptPayId;
  if (id.kind === "ewallet") return `${masked.slice(0, 3)}-${masked.slice(3, 7)}-${masked.slice(7, 11)}-${masked.slice(11)}` as MaskedPromptPayId;
  return `${masked.slice(0, 1)}-${masked.slice(1, 5)}-${masked.slice(5, 10)}-${masked.slice(10, 12)}-${masked.slice(12)}` as MaskedPromptPayId;
}
