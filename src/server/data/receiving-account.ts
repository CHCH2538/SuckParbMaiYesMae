import "server-only";
import { z } from "zod";
import { maskPromptPayId, parsePromptPayId, parseStoredPromptPayId, type MaskedPromptPayId } from "@/domain/promptpay-id";
import { readPromptPayQr } from "@/domain/promptpay-qr-read";
import { PromptPayKeyMissingError, sealPromptPayId } from "../crypto/promptpay-cipher";
import type { PromptPayColumn } from "../crypto/promptpay-envelope";
import { InvalidInputError } from "./mutation";

/**
 * The Money holder's receiving account as a form sends it (SUC-48): typed (`promptPayId`) or the text
 * of their own bank QR (`promptPayQr`), never both. The QR text is untrusted: the server parses it
 * itself (CRC, PromptPay AID, mobile number or national ID) and keeps only the PromptPay ID. Neither
 * value is ever logged; issues carry a path and a code only.
 */
export const receivingAccountFields = {
  promptPayId: z.string().max(40).optional(),
  /** A real payment code is well under this; a bound on what is parsed. */
  promptPayQr: z.string().max(512).optional(),
};

/** A stored PromptPay ID (digits) as the only form that may leave the database: masked. */
export function maskedAccountOf(stored: string): MaskedPromptPayId | null {
  const id = parseStoredPromptPayId(stored);
  return id ? maskPromptPayId(id) : null;
}

/**
 * The value to write for a PromptPay ID (digits), through promptpay-cipher.ts. Call it before the
 * first write. In Production with no PROMPTPAY_KEY, saving is refused (SUC-53): an issue on
 * `promptPayId` with code `unavailable`, which every form shows as "try again later", never a crash.
 */
export function sealedReceivingAccount(mutation: string, column: PromptPayColumn, digits: string): string {
  try {
    return sealPromptPayId(column, digits);
  } catch (error) {
    if (error instanceof PromptPayKeyMissingError) throw new InvalidInputError(mutation, [{ path: "promptPayId", code: "unavailable" }]);
    throw error;
  }
}

type Sent = { promptPayId?: string | undefined; promptPayQr?: string | undefined };

/**
 * The PromptPay ID (digits only) from what was sent, or an issue on `promptPayId`:
 * required, both (typed and QR together: refused, never guessed), invalid (typed), or
 * qr-not-payment / qr-not-promptpay / qr-damaged.
 */
export function receivingAccountOf(sent: Sent, ctx: z.RefinementCtx): string {
  const typed = sent.promptPayId?.trim() ?? "";
  const qr = sent.promptPayQr?.trim() ?? "";
  const issue = (code: string) => {
    ctx.addIssue({ code: "custom", path: ["promptPayId"], params: { code } });
    return z.NEVER;
  };
  if (typed && qr) return issue("both");
  if (qr) {
    const read = readPromptPayQr(qr);
    return read.ok ? read.id.value : issue(`qr-${read.reason}`);
  }
  if (!typed) return issue("required");
  return parsePromptPayId(typed)?.value ?? issue("invalid");
}
