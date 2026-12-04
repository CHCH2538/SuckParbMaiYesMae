import { assertSatang, type Satang } from "./money";
import type { PromptPayId } from "./promptpay-id";

/**
 * The PromptPay QR payload (SUC-11): Thai QR Payment, EMVCo merchant-presented format.
 * Each field is ID (2 digits) + length (2 digits) + value; the payload ends with a CRC-16 of
 * everything before it. Pure: the server turns the payload into an image.
 */

const PROMPTPAY_AID = "A000000677010111";

function field(id: string, value: string): string {
  if (value.length > 99) throw new RangeError(`EMVCo field ${id} is too long`);
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, start 0xFFFF), as 4 uppercase hex digits. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * The account field: a mobile number as 0066 + the number without its leading 0 (sub-tag 01); a national
 * ID as is (02); an e-Wallet ID as is (03).
 */
function account(id: PromptPayId): string {
  if (id.kind === "phone") return field("01", `0066${id.value.slice(1)}`);
  return field(id.kind === "ewallet" ? "03" : "02", id.value);
}

/** Satang as the EMVCo amount: baht with exactly two decimals, no separators ("10000.50"). */
function amountText(satang: Satang): string {
  return `${Math.trunc(satang / 100)}.${String(satang % 100).padStart(2, "0")}`;
}

/**
 * The payload for paying `id`. With `satang`, the QR is single-use style (point of initiation 12) and
 * the bank app fills in the exact amount; without it, the payer types the amount (11).
 */
export function promptPayPayload(id: PromptPayId, satang?: Satang): string {
  if (satang !== undefined) {
    assertSatang(satang);
    if (satang <= 0) throw new RangeError("A PromptPay QR amount must be above zero");
  }
  const body =
    field("00", "01") +
    field("01", satang === undefined ? "11" : "12") +
    field("29", field("00", PROMPTPAY_AID) + account(id)) +
    field("53", "764") +
    (satang === undefined ? "" : field("54", amountText(satang))) +
    field("58", "TH") +
    "6304";
  return body + crc16(body);
}
