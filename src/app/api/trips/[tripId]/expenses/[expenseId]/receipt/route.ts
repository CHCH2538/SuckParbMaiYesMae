import { getDataContext } from "@/server/data";
import { appwriteReceiptImages } from "@/server/data/receipt-images";
import { getReceiptImageFor } from "@/server/data/receipts";
import { slipImageResponse } from "@/server/slip-image-response";

export const dynamic = "force-dynamic";

/**
 * A Pool expense's Receipt photo (SUC-21). Auth: the session. Every Member of the expense's Trip gets it;
 * anyone else, signed in or not, and another Trip's expense get the same 404 as an expense with no
 * Receipt. Served exactly like a Slip image: private, never cached, never sniffed.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/trips/[tripId]/expenses/[expenseId]/receipt">) {
  const { tripId, expenseId } = await params;
  return slipImageResponse(await getReceiptImageFor(await getDataContext(), appwriteReceiptImages(), tripId, expenseId));
}
