import "server-only";
import type { SettlementTransferView } from "@/server/data/settlement";
import { qrSvg } from "@/server/qr-svg";
import type { SettlementQr, SettlementTransfer } from "./_components/types";

// The data layer's Settlement in the shape of the designer's screens (SUC-27, #155). The calculation
// is not bent: this only adds links and turns the QR payload into its SVG.

export const settlementPath = (tripId: string) => `/trips/${encodeURIComponent(tripId)}/settlement`;

export const transferHref = (tripId: string, transferId: string) => `${settlementPath(tripId)}?transfer=${encodeURIComponent(transferId)}`;

/** One transfer for the screens: everything but the QR, which only the payer's sheet gets (qrOf). */
export function uiTransferOf(tripId: string, t: SettlementTransferView): SettlementTransfer {
  return {
    transferId: t.transferId,
    from: t.from,
    to: t.to,
    satang: t.satang,
    status: t.status,
    ...(t.sentAt && { sentAt: t.sentAt }),
    ...(t.receivedAt && { receivedAt: t.receivedAt }),
    receiverHasPromptPay: t.receiverHasPromptPay,
    href: transferHref(tripId, t.transferId),
  };
}

/**
 * The payer's QR, made on the server for this request only: the data layer gives a payload only to the
 * payer, through SUC-38's gate (or the Pool wallet's account). Never cached, never logged.
 */
export const qrOf = (t: SettlementTransferView): SettlementQr | undefined => (t.qr ? { svg: qrSvg(t.qr.payload), masked: t.qr.masked } : undefined);
