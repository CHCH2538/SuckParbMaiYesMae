"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { createTrip, updateTripLook } from "@/server/data/trips";

/** S03 Create trip: saves, then opens S04 "just created" with the first Invite link. Returns only when saving failed. */
export async function createTripAction(input: unknown): Promise<ActionResult<never>> {
  const result = await runAction(createTrip, input);
  if (!result.ok && result.error === "forbidden") redirect("/sign-in");
  if (result.ok) redirect(`/trips/${result.data.tripId}/invite?created=1`);
  return result;
}

/** S17 Trip settings: the Trip creator changes the code, colour or sticker. */
export async function updateTripLookAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(updateTripLook, input);
  if (!result.ok) return result;
  revalidatePath("/", "layout"); // the look shows on My Trips and every page of the Trip
  return { ok: true, data: undefined };
}
