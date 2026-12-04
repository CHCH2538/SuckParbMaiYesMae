import { isCronRequest } from "@/server/cron-auth";
import { tablesDb } from "@/server/data/db";
import { appwriteSlipImages } from "@/server/data/slip-images";
import { deleteExpiredSlipDrafts } from "@/server/data/slips";

export const dynamic = "force-dynamic";

/**
 * Daily (vercel.json crons): deletes Slips whose QR couldn't be read and that were never sent, 24 hours
 * on, with their images (SUC-12). Auth: `Authorization: Bearer <CRON_SECRET>`, sent by Vercel Cron.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  const deleted = await deleteExpiredSlipDrafts(tablesDb(), appwriteSlipImages());
  return Response.json({ deleted }, { headers: { "Cache-Control": "no-store" } });
}
