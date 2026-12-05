import "server-only";
import { z } from "zod";
import { maskPromptPayId, parsePromptPayId, parseStoredPromptPayId, type MaskedPromptPayId, type PromptPayId } from "@/domain/promptpay-id";
import { readPromptPayQr } from "@/domain/promptpay-qr-read";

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

/**
 * SUC-54: what a Closed Trip's `pool_wallets.promptPayId` (a required column) holds once its Money holder
 * deleted their account. Not digits, so it can never be paid to: every reader takes it as no receiving
 * account (no QR, no mask). SUC-53's cipher must pass it through as is, neither sealing nor opening it.
 */
export const REMOVED_PROMPTPAY_ID = "removed";

/** A Trip's stored receiving account as a PromptPay ID, or null when there is none. The one way to read it. */
export function tripPromptPayIdOf(stored: string): PromptPayId | null {
  return stored === REMOVED_PROMPTPAY_ID ? null : parseStoredPromptPayId(stored);
}

/** A stored PromptPay ID (digits) as the only form that may leave the database: masked. */
export function maskedAccountOf(stored: string): MaskedPromptPayId | null {
  const id = tripPromptPayIdOf(stored);
  return id ? maskPromptPayId(id) : null;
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
