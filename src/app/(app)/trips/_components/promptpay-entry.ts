import type { PromptPayId } from "@/domain/promptpay-id";

/**
 * How the Money holder gave their PromptPay (SUC-48): typed, or read from their own bank QR and
 * confirmed. The QR's text goes to the server, which parses it again; the picture never leaves the
 * device and is never kept.
 */
export type PromptPayEntry =
  | { kind: "typed"; text: string }
  | { kind: "qr"; payload: string; id: PromptPayId; hadAmount: boolean };

/** Why a picture was refused. One plain message each (strings: receivingAccount.refused). */
export type QrRefusal = "no-qr" | "not-payment" | "not-promptpay" | "damaged";

export type QrReadResult = { ok: true; payload: string; id: PromptPayId; hadAmount: boolean } | { ok: false; reason: QrRefusal };

/** Reads a picked picture in the browser: decodes the QR, then checks it is a PromptPay transfer QR. */
export type ReadQr = (file: File) => Promise<QrReadResult>;

export const emptyPromptPayEntry: PromptPayEntry = { kind: "typed", text: "" };
