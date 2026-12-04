import { parseEwalletId, parsePromptPayId, type PromptPayId } from "./promptpay-id";
import { crc16 } from "./promptpay-qr";

/**
 * Reads the PromptPay ID out of a person's own receive-money QR (SUC-48, "read and rebuild"). The same
 * code runs in the browser (to show the confirm step) and on the server, which never trusts the
 * browser's reading and parses the decoded text again. Only the ID is kept; the pay QR is always our own
 * (SUC-11), with each Member's exact amount. Pure: never log the text it reads.
 *
 * Thai QR Payment, on top of EMVCo Merchant-Presented Mode: each field is ID (2 digits) + length
 * (2 digits) + value. Accepted: tag 00 = "01" first; tag 29 (PromptPay) whose sub-tag 00 is the credit
 * transfer AID A000000677010111 and which holds exactly one of sub-tag 01 (mobile number, "0066" + 9
 * digits), 02 (national ID, 13 digits) or 03 (e-Wallet ID, 15 digits; many bank apps' receive QRs use
 * one); currency 764 and country TH; tag 63 last, a CRC-16/CCITT-FALSE over everything before its value.
 * An amount (tag 54) is ignored. Refused: bill payment (tag 30), shop codes, one-time-authorisation and
 * other AIDs, bank accounts (04), foreign codes.
 */

export type PromptPayQrReading =
  | { ok: true; id: PromptPayId; hadAmount: boolean }
  /** not-payment: not an EMVCo payment code. not-promptpay: a payment code we can't pay into. damaged: bad checksum or cut off. */
  | { ok: false; reason: "not-payment" | "not-promptpay" | "damaged" };

/** PromptPay credit transfer (tag 29, sub-tag 00). */
const PROMPTPAY_AID = "A000000677010111";
/** Longer than any real payment code; a bound on what is parsed. */
const MAX_LENGTH = 512;

type Field = { id: string; value: string };

/** Splits TLV text into fields, or null when the lengths don't add up exactly or a tag repeats. */
function fields(text: string): Field[] | null {
  const out: Field[] = [];
  let at = 0;
  while (at < text.length) {
    const head = text.slice(at, at + 4);
    if (!/^\d{4}$/.test(head)) return null;
    const length = Number(head.slice(2));
    const value = text.slice(at + 4, at + 4 + length);
    if (value.length !== length) return null;
    out.push({ id: head.slice(0, 2), value });
    at += 4 + length;
  }
  return new Set(out.map((f) => f.id)).size === out.length ? out : null;
}

const refuse = (reason: "not-payment" | "not-promptpay" | "damaged"): PromptPayQrReading => ({ ok: false, reason });

export function readPromptPayQr(input: string): PromptPayQrReading {
  const text = input.trim();
  // Every EMVCo payment code starts with tag 00 = "01" (payload format indicator).
  if (text.length > MAX_LENGTH || !text.startsWith("000201")) return refuse("not-payment");
  // Tag 63 closes the code: "6304" + 4 hex digits, a CRC of everything up to and including "6304".
  const crc = /6304([0-9A-Fa-f]{4})$/.exec(text);
  if (!crc || crc16(text.slice(0, -4)) !== crc[1]!.toUpperCase()) return refuse("damaged");
  const top = fields(text);
  if (!top || top.at(-1)?.id !== "63") return refuse("not-payment");
  const tag = (id: string) => top.find((f) => f.id === id)?.value;

  if (tag("53") !== "764" || tag("58") !== "TH") return refuse("not-promptpay");
  const promptPay = fields(tag("29") ?? "");
  if (!promptPay || promptPay.find((f) => f.id === "00")?.value !== PROMPTPAY_AID) return refuse("not-promptpay");
  const accounts = promptPay.filter((f) => f.id !== "00");
  if (accounts.length !== 1) return refuse("not-promptpay");
  const [account] = accounts as [Field];

  const expected = { "01": "phone", "02": "national-id", "03": "ewallet" } as const;
  const id =
    account.id === "01" && /^0066\d{9}$/.test(account.value)
      ? parsePromptPayId(`0${account.value.slice(4)}`)
      : account.id === "02" && /^\d{13}$/.test(account.value)
        ? parsePromptPayId(account.value)
        : account.id === "03"
          ? parseEwalletId(account.value)
          : null;
  // The parsers re-check the kind: a mobile number (06, 08, 09), a national ID's check digit, 15 digits.
  if (!id || id.kind !== expected[account.id as keyof typeof expected]) return refuse("not-promptpay");
  return { ok: true, id, hadAmount: tag("54") !== undefined };
}
