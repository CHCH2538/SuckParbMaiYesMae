"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { appwriteReceiptImages } from "@/server/data/receipt-images";
import { appwriteSlipImages } from "@/server/data/slip-images";
import { archiveTrip, deleteTripMutation, unarchiveTrip } from "@/server/data/trip-lifecycle";

// SUC-46. The page binds tripId. Bound values come back from the browser, so the data layer checks them
// like any other input: authorize decides (the Trip creator only), never these arguments.

const settingsPath = (tripId: string) => `/trips/${encodeURIComponent(tripId)}/settings`;

/** เก็บทริป: read-only for everyone until the Trip creator brings it back. Then settings, with a toast. */
export async function archiveTripAction(tripId: string): Promise<ActionResult> {
  const result = await runAction(archiveTrip, { tripId });
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`${settingsPath(tripId)}?archived=1`);
}

/** เอาทริปกลับมา: the Trip is as it was. Then settings, with a toast. */
export async function unarchiveTripAction(tripId: string): Promise<ActionResult> {
  const result = await runAction(unarchiveTrip, { tripId });
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(`${settingsPath(tripId)}?unarchived=1`);
}

/** ลบทริป: the typed name must match. Then My Trips, with a toast. */
export async function deleteTripAction(tripId: string, _state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const name = formData.get("name");
  const result = await runAction(deleteTripMutation({ slips: appwriteSlipImages(), receipts: appwriteReceiptImages() }), { tripId, name: typeof name === "string" ? name : "" });
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect("/?deletedTrip=1");
}
