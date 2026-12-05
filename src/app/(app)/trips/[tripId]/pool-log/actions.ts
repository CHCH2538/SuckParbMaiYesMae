"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { voidPayment } from "@/server/data/payments";

// The page binds tripId and paymentId. Bound values come back from the browser, so the data layer
// checks them like any other input: authorize decides, never these arguments.

/** SUC-56 M5: the Money holder voids a payment recorded by hand, then back to the Pool log with the toast. */
export async function voidPaymentAction(tripId: string, paymentId: string, _state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const reason = formData.get("reason");
  const result = await runAction(voidPayment, { tripId, paymentId, reason: typeof reason === "string" ? reason : "" });
  if (!result.ok) return result;
  revalidatePath("/trips/[tripId]", "layout");
  redirect(`/trips/${encodeURIComponent(tripId)}/pool-log?voided=1`);
}
