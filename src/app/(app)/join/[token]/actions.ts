"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { joinTrip } from "@/server/data/members";

/**
 * S05 Join: joins (or claims a Name-only Member), then opens the Trip home. A claim that waits for
 * the Trip creator's OK returns ok and the page shows the waiting state; anything else returns only
 * on failure.
 */
export async function joinTripAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(joinTrip, input);
  if (!result.ok) return result;
  if (!result.data.pending) redirect(`/trips/${encodeURIComponent(result.data.tripId)}`);
  revalidatePath("/trips/[tripId]/members", "page");
  return { ok: true, data: undefined };
}
