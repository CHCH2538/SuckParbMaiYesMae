"use server";

import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { joinTrip } from "@/server/data/members";

/** S05 Join: joins (or claims a name-only Member), then opens the Trip home. Returns only on failure. */
export async function joinTripAction(input: unknown): Promise<ActionResult<never>> {
  const result = await runAction(joinTrip, input);
  if (result.ok) redirect(`/trips/${encodeURIComponent(result.data.tripId)}`);
  return result;
}
