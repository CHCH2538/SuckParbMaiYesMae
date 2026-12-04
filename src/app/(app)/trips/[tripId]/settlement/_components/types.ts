import type { ActionResult } from "@/lib/action-result";
import type { Satang } from "@/domain/money";
import type { MaskedPromptPayId } from "@/domain/promptpay-id";

/**
 * One side of a Settlement transfer. A Member, or the Pool wallet: money left in it is paid out by the
 * Money holder in the same set (and, after a Shortfall, money owed to it is paid to them).
 */
export type SettlementParty =
  | { kind: "member"; memberId: string; displayName: string; isMe: boolean }
  | { kind: "pool"; holderName: string; holderIsMe: boolean };

/** todo: nothing yet. sent: the payer tapped โอนแล้ว (it doesn't count). received: the receiver confirmed: done. */
export type SettlementStatus = "todo" | "sent" | "received";

export type SettlementTransfer = {
  transferId: string;
  from: SettlementParty;
  to: SettlementParty;
  satang: Satang;
  status: SettlementStatus;
  /** ISO time the payer tapped โอนแล้ว. With status sent or received. */
  sentAt?: string;
  /** ISO time the receiver confirmed. With status received. */
  receivedAt?: string;
  /** The receiver has a PromptPay on file (SUC-38), so the payer gets a QR. Always true for the Pool wallet's. */
  receiverHasPromptPay: boolean;
  /** Opens this transfer's sheet (S15). */
  href: string;
};

/** As the Advance actions: `changed` means the transfer was worked out again after the sheet opened. */
export type SettlementActionResult = ActionResult | { ok: false; error: "closed" | "changed" };
export type SettlementAction = (state: SettlementActionResult | null, formData: FormData) => Promise<SettlementActionResult>;

/** The receiver's PromptPay for the payer's QR: the server makes the SVG with the exact amount. */
export type SettlementQr = { svg: string; masked: MaskedPromptPayId };

/** Who does what on a transfer, from where the viewer stands. */
export type TransferRole = "payer" | "receiver" | "viewer";

export const isMine = (party: SettlementParty) => (party.kind === "member" ? party.isMe : party.holderIsMe);

export const roleOf = (t: Pick<SettlementTransfer, "from" | "to">): TransferRole =>
  isMine(t.from) ? "payer" : isMine(t.to) ? "receiver" : "viewer";
