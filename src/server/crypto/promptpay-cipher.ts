import "server-only";
import { readPromptPayKeyEnv } from "../env";
import { decryptPromptPayId, encryptPromptPayId, isPlainPromptPayId, PromptPayCipherError, type PromptPayColumn } from "./promptpay-envelope";

/**
 * Every PromptPay ID the app writes or reads goes through here (SUC-53): `sealPromptPayId` just
 * before a value is written to a promptPayId column, `openPromptPayId` on a stored value before it is
 * compared, masked or put in a QR. Encrypted values are random each time, so stored values are never
 * compared with each other or with input: always the opened digits.
 *
 * With PROMPTPAY_KEY set, writes are encrypted (promptpay-envelope.ts). Without it the app keeps working
 * as before SUC-53: it writes the plain digits and warns once. Never logs a number or the key.
 */

let warnedNoKey = false;

/** The value to store for a PromptPay ID (digits): encrypted when a key is set, else the digits. */
export function sealPromptPayId(column: PromptPayColumn, digits: string): string {
  const { PROMPTPAY_KEY: key } = readPromptPayKeyEnv();
  if (key) return encryptPromptPayId(key, column, digits);
  if (!isPlainPromptPayId(digits)) throw new PromptPayCipherError("Only a PromptPay ID of digits can be saved");
  if (!warnedNoKey) {
    warnedNoKey = true;
    console.warn("PROMPTPAY_KEY is not set: PromptPay IDs are saved unencrypted (SUC-53)");
  }
  return digits;
}

/** The PromptPay ID (digits) in a stored value, encrypted or an older plain one. Throws if unreadable. */
export function openPromptPayId(column: PromptPayColumn, stored: string): string {
  return decryptPromptPayId(readPromptPayKeyEnv().PROMPTPAY_KEY, column, stored);
}
