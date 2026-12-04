"use server";

import { redirect } from "next/navigation";
import { ForbiddenError, InvalidInputError, runMutation } from "@/server/data";
import { createTrip, updateTripLook } from "@/server/trips/mutations";

/** What a form shows when saving fails: the field paths to mark, never the submitted values. */
export type SaveResult = { ok: false; error: "invalid"; fields: string[] } | { ok: false; error: "failed" };

async function save<T>(run: () => Promise<T>): Promise<T | SaveResult> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof InvalidInputError) return { ok: false, error: "invalid", fields: error.issues.map((i) => i.path) };
    if (error instanceof ForbiddenError) redirect("/sign-in");
    console.error("Saving a Trip failed:", error instanceof Error ? error.name : "unknown error");
    return { ok: false, error: "failed" };
  }
}

/** S03 Create trip: saves, then opens the new Trip. */
export async function createTripAction(input: unknown): Promise<SaveResult> {
  const result = await save(() => runMutation(createTrip, input));
  if ("tripId" in result) redirect(`/trips/${result.tripId}`);
  return result;
}

/** S17 Trip settings: the Trip creator changes the code, colour or sticker. */
export async function updateTripLookAction(input: unknown): Promise<SaveResult | { ok: true }> {
  const result = await save(async () => {
    await runMutation(updateTripLook, input);
    return { ok: true as const };
  });
  return result;
}
