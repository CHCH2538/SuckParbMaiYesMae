"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { deleteItineraryItem, moveItineraryItem, saveItineraryItem } from "@/server/data/itinerary";

// The Itinerary's forms (SUC-19) send every value in FormData, tripId included. It comes from the
// browser, so the data layer checks it like any other input: authorize decides, never these values.
// Each returns ActionResult; `invalid` issues by path: date (required, out_of_range), time (invalid),
// title (required, too_long), note (too_long), mapUrl (invalid, too_long); move: direction (required).

const text = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

const listPath = (tripId: string) => `/trips/${encodeURIComponent(tripId)}/itinerary`;

/** Add (no itemId) or edit an item, then back to the Itinerary. */
export async function saveItineraryItemAction(_state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const tripId = text(formData, "tripId");
  const result = await runAction(saveItineraryItem, {
    tripId,
    itemId: text(formData, "itemId"),
    date: text(formData, "date"),
    time: text(formData, "time"),
    title: text(formData, "title"),
    note: text(formData, "note"),
    mapUrl: text(formData, "mapUrl"),
  });
  if (!result.ok) return result;
  revalidatePath("/trips/[tripId]", "layout");
  redirect(listPath(tripId));
}

/** Move an item one place up or down. The list shows the move at once and stays where it is. */
export async function moveItineraryItemAction(_state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const result = await runAction(moveItineraryItem, {
    tripId: text(formData, "tripId"),
    itemId: text(formData, "itemId"),
    direction: text(formData, "direction"),
  });
  if (!result.ok) return result;
  revalidatePath("/trips/[tripId]", "layout");
  return { ok: true, data: undefined };
}

/** Delete an item for good, then back to the Itinerary. */
export async function deleteItineraryItemAction(_state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const tripId = text(formData, "tripId");
  const result = await runAction(deleteItineraryItem, { tripId, itemId: text(formData, "itemId") });
  if (!result.ok) return result;
  revalidatePath("/trips/[tripId]", "layout");
  redirect(listPath(tripId));
}
