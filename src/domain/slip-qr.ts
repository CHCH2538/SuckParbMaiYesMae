import { crc16 } from "./promptpay-qr";

/**
 * The QR on a Thai bank Slip (SUC-13, ADR 0001). TLV like PromptPay: ID (2 digits), length (2 digits),
 * value. Tag 00 holds 00 (API ID), 01 (the sending bank's 3-digit code) and 02 (the transaction
 * reference); 51 is the country; 91 is a CRC-16 of everything before its value. Some bank apps print
 * the CRC without its leading zeros, which is tolerated. Pure: never log what it reads.
 */

export type SlipQr = { bankCode: string; transRef: string };

type Field = { id: string; value: string; start: number };

/** Splits TLV text into fields, or null when it doesn't add up exactly. */
function fields(text: string): Field[] | null {
  const out: Field[] = [];
  let at = 0;
  while (at < text.length) {
    const head = text.slice(at, at + 4);
    if (!/^\d{4}$/.test(head)) return null;
    const length = Number(head.slice(2));
    const value = text.slice(at + 4, at + 4 + length);
    if (value.length !== length) return null;
    out.push({ id: head.slice(0, 2), value, start: at });
    at += 4 + length;
  }
  return out;
}

function crcMatches(text: string, crc: Field): boolean {
  if (!/^[0-9A-Fa-f]{1,4}$/.test(crc.value)) return false;
  const printed = parseInt(crc.value, 16);
  const before = text.slice(0, crc.start);
  // Over the tag and length as printed, or as "9104" when the app shortened the value after computing it.
  return [`${before}91${String(crc.value.length).padStart(2, "0")}`, `${before}9104`].some((body) => parseInt(crc16(body), 16) === printed);
}

/** The bank code and transaction reference, or null when `text` is not a valid Slip QR. */
export function readSlipQr(text: string): SlipQr | null {
  const top = fields(text.trim());
  const crc = top?.at(-1);
  if (!top || !crc || crc.id !== "91" || !crcMatches(text.trim(), crc)) return null;
  const inner = fields(top.find((f) => f.id === "00")?.value ?? "");
  const bankCode = inner?.find((f) => f.id === "01")?.value;
  const transRef = inner?.find((f) => f.id === "02")?.value;
  if (!bankCode || !/^\d{3}$/.test(bankCode) || !transRef || !/^[0-9A-Za-z]{1,50}$/.test(transRef)) return null;
  return { bankCode, transRef };
}
