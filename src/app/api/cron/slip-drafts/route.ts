import { isCronRequest } from "@/server/cron-auth";
import { tablesDb } from "@/server/data/db";
import { appwriteReceiptImages } from "@/server/data/receipt-images";
import { appwriteSlipImages } from "@/server/data/slip-images";
import { deleteExpiredSignIns } from "@/server/data/sign-ins";
import { deleteExpiredSlipPicks } from "@/server/data/slip-picks";
import { deleteExpiredSlipDrafts } from "@/server/data/slips";
import { finishPendingTripDeletions } from "@/server/data/trip-lifecycle";
import { deleteExpiredOAuthRows } from "@/server/data/claude-grants";
import { deleteOldLimitWindows } from "@/server/limits";

export const dynamic = "force-dynamic";

/**
 * Daily (vercel.json crons): deletes Slips whose QR couldn't be read and that were never sent, 24 hours
 * on, with their images (SUC-12), and Slip images sent to the bot whose Collection was never picked
 * (SUC-17), and web sign-in attempts past their time (sign-ins.ts). It also finishes any Trip delete
 * that was cut off part-way (SUC-46), per-minute rate-limit counters more than an hour old (SUC-52),
 * and expired Claude connection codes, tokens and grants (SUC-29).
 * Auth: `Authorization: Bearer <CRON_SECRET>`, sent by Vercel Cron.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  const db = tablesDb();
  const images = appwriteSlipImages();
  const deleted =
    (await deleteExpiredSlipDrafts(db, images)) + (await deleteExpiredSlipPicks(db, images)) + (await deleteExpiredSignIns(db)) + (await finishPendingTripDeletions(db, { slips: images, receipts: appwriteReceiptImages() })) + (await deleteOldLimitWindows(db)) + (await deleteExpiredOAuthRows(db));
  return Response.json({ deleted }, { headers: { "Cache-Control": "no-store" } });
}
