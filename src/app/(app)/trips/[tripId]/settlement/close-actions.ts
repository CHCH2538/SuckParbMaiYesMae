"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDataContext, runAction } from "@/server/data";
import { closeTrip } from "@/server/data/close-trip";
import { isClosedTripFor } from "@/server/data/pool-expenses";
import type { CloseTripResult } from "../_components/close-trip";

// SUC-28 Close a Trip. The page binds tripId (the form's hidden tripId is not read). The form sends the
// Settlement's `version` and, only once the box is ticked, `confirmUnsettled=1`; whether any transfer is
// still open is the data layer's own reading, never the form's.

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
};

/** Closed: every Trip screen reads it again, then the Closed Trip home with "ปิดทริปแล้ว". */
function closed(tripId: string): never {
  revalidatePath("/trips/[tripId]", "layout");
  redirect(`/trips/${encodeURIComponent(tripId)}?closed=1`);
}

/** CloseTripSheet's action. Trip creator only (`forbidden` otherwise). */
export async function closeTripAction(tripId: string, _state: CloseTripResult | null, formData: FormData): Promise<CloseTripResult> {
  const result = await runAction(closeTrip, { tripId, version: text(formData, "version") ?? "", confirmUnsettled: text(formData, "confirmUnsettled") });
  if (result.ok) closed(tripId);
  if (result.error === "invalid" && result.issues.some((i) => i.path === "version" && i.code === "changed")) return { ok: false, error: "changed" };
  // A second tap after the first one closed it: the same answer as the first.
  if (result.error === "forbidden" && (await isClosedTripFor(await getDataContext(), tripId))) closed(tripId);
  return result;
}
