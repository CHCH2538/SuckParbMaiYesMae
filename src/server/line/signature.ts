import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * True when `signature` (the X-Line-Signature header) is the base64 HMAC-SHA256 of the raw request
 * body under the channel secret. Compared in constant time. Never log the body or the signature.
 * https://developers.line.biz/en/docs/messaging-api/receiving-messages/#verify-signature
 */
export function isValidLineSignature(channelSecret: string, rawBody: Buffer, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", channelSecret).update(rawBody).digest();
  const given = Buffer.from(signature, "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
