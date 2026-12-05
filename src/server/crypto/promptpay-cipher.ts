import "server-only";
import { readPromptPayKeyEnv } from "../env";
import {
  decryptPromptPayId,
  encryptPromptPayId,
  isPlainPromptPayId,
  PromptPayCipherError,
  REMOVED_PROMPTPAY_ID,
  type PromptPayColumn,
} from "./promptpay-envelope";

/**
 * Every PromptPay ID the app writes or reads goes through here (SUC-53): `sealPromptPayId` just
 * before a value is written to a promptPayId column, `openPromptPayId` on a stored value before it is
 * compared, masked or put in a QR. Encrypted values are random each time, so stored values are never
 * compared with each other or with input: always the opened digits.
 *
 * With PROMPTPAY_KEY set, writes are encrypted (promptpay-envelope.ts). Without it, in dev and Preview,
 * the app keeps working as before SUC-53: it writes the plain digits and warns once. In Production
 * (VERCEL_ENV "production") a write with no key throws instead: a number is never saved plain there
 * (security, #187). Never logs a number or the key.
 *
 * PROMPTPAY_STRICT exactly "on" (SUC-60): reads refuse a value still stored plain, as unreadable. The
 * owner turns it on in Production once the conversion script has left no plain value. Writes don't change.
 *
 * REMOVED_PROMPTPAY_ID (SUC-54) is not a number: both functions pass it through unchanged.
 */

export { REMOVED_PROMPTPAY_ID };

/** In Production with no PROMPTPAY_KEY: saving is refused. Writers show it as a message (sealedReceivingAccount). */
export class PromptPayKeyMissingError extends PromptPayCipherError {
  override name = "PromptPayKeyMissingError";
}

let warnedNoKey = false;

/** The value to store for a PromptPay ID (digits): encrypted when a key is set, else (not in Production) the digits. */
export function sealPromptPayId(column: PromptPayColumn, digits: string): string {
  if (digits === REMOVED_PROMPTPAY_ID) return digits;
  const { PROMPTPAY_KEY: key, VERCEL_ENV } = readPromptPayKeyEnv();
  if (key) return encryptPromptPayId(key, column, digits);
  if (VERCEL_ENV === "production") throw new PromptPayKeyMissingError("PROMPTPAY_KEY is not set in Production: a PromptPay ID can't be saved");
  if (!isPlainPromptPayId(digits)) throw new PromptPayCipherError("Only a PromptPay ID of digits can be saved");
  if (!warnedNoKey) {
    warnedNoKey = true;
    console.warn("PROMPTPAY_KEY is not set: PromptPay IDs are saved unencrypted (SUC-53)");
  }
  return digits;
}

/** Columns already logged as holding a refused plain value, on this server instance. */
const warnedPlainRefused = new Set<PromptPayColumn>();

/**
 * The PromptPay ID (digits) in a stored value, encrypted or an older plain one. Throws if unreadable.
 * With PROMPTPAY_STRICT on (SUC-60, after the conversion), an older plain value is unreadable too:
 * refused with PromptPayCipherError, and logged once per column with the column's name only.
 */
export function openPromptPayId(column: PromptPayColumn, stored: string): string {
  if (stored === REMOVED_PROMPTPAY_ID) return stored;
  const { PROMPTPAY_KEY: key, PROMPTPAY_STRICT: strict } = readPromptPayKeyEnv();
  if (strict && isPlainPromptPayId(stored)) {
    if (!warnedPlainRefused.has(column)) {
      warnedPlainRefused.add(column);
      console.warn(`PromptPay ID refused: stored unencrypted in ${column} while PROMPTPAY_STRICT is on (SUC-60)`);
    }
    throw new PromptPayCipherError(`PromptPay ID in ${column} is stored unencrypted and PROMPTPAY_STRICT is on`);
  }
  return decryptPromptPayId(key, column, stored);
}
