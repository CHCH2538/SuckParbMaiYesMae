"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { getDataContext, runAction } from "@/server/data";
import { approveAdvance, deleteAdvance, recordAdvance, recordAdvanceRepayment, rejectAdvance, updateAdvance } from "@/server/data/advances";
import { isClosedTripFor } from "@/server/data/pool-expenses";
import { poolExpenseInput } from "../expenses/form-data";
import type { AdvanceActionResult } from "./types";

// SUC-22 Advances. The page binds tripId (and expenseId); bound values come back from the browser, so
// the data layer checks them like any other input. Who paid, the status and every amount owed come
// from the server's records, never the form. No redirects: the screens (designer) decide where to go.
// `version` is getAdvanceFor's (or listPendingAdvancesFor's) `version`, bound by the page: the action
// is refused (`version` / `changed`) if the Advance changed since the screen was read.

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

/** A result whose data the form doesn't need. */
const noData = (result: ActionResult<unknown>): ActionResult => (result.ok ? { ok: true, data: undefined } : result);

/** Saved: every Trip screen reads it again. Refused because the Trip was Closed meanwhile: its own line. */
async function done<Data>(tripId: string, result: ActionResult<Data>): Promise<AdvanceActionResult<Data>> {
  if (result.ok) {
    revalidatePath("/trips/[tripId]", "layout");
    return result;
  }
  if (result.error === "forbidden" && (await isClosedTripFor(await getDataContext(), tripId))) return { ok: false, error: "closed" };
  return result;
}

/** S11 "I paid with my own money". FormData as the Pool expense form: title, amount, spentOn, categoryId, note, chargedTo, member (repeats). */
export async function recordAdvanceAction(
  tripId: string,
  _state: AdvanceActionResult<{ expenseId: string }> | null,
  formData: FormData,
): Promise<AdvanceActionResult<{ expenseId: string }>> {
  // TODO(SUC-21): the Receipt photo, once SUC-21 adds Receipt upload.
  return done(tripId, await runAction(recordAdvance, poolExpenseInput(tripId, formData)));
}

/** Edit an Advance. The same FormData as recording one. */
export async function updateAdvanceAction(
  tripId: string,
  expenseId: string,
  version: string,
  _state: AdvanceActionResult | null,
  formData: FormData,
): Promise<AdvanceActionResult> {
  const result = await runAction(updateAdvance, { ...poolExpenseInput(tripId, formData), expenseId, version });
  return done(tripId, noData(result));
}

/** Delete an Advance. Bound to (tripId, expenseId, version), so the form sends nothing. */
export async function deleteAdvanceAction(tripId: string, expenseId: string, version: string): Promise<AdvanceActionResult> {
  return done(tripId, noData(await runAction(deleteAdvance, { tripId, expenseId, version })));
}

/** S14 approve. Bound to (tripId, expenseId, version). */
export async function approveAdvanceAction(tripId: string, expenseId: string, version: string): Promise<AdvanceActionResult> {
  return done(tripId, noData(await runAction(approveAdvance, { tripId, expenseId, version })));
}

/** S14 reject. FormData: `reason` (1–200 characters). */
export async function rejectAdvanceAction(
  tripId: string,
  expenseId: string,
  version: string,
  _state: AdvanceActionResult | null,
  formData: FormData,
): Promise<AdvanceActionResult> {
  return done(tripId, noData(await runAction(rejectAdvance, { tripId, expenseId, version, reason: text(formData, "reason") })));
}

/** The Money holder pays an approved Advance back early. FormData: `amount` (baht text), `paidOn` (YYYY-MM-DD). */
export async function recordAdvanceRepaymentAction(
  tripId: string,
  expenseId: string,
  version: string,
  _state: AdvanceActionResult<{ owedSatang: number }> | null,
  formData: FormData,
): Promise<AdvanceActionResult<{ owedSatang: number }>> {
  const result = await runAction(recordAdvanceRepayment, { tripId, expenseId, version, amount: text(formData, "amount"), paidOn: text(formData, "paidOn") });
  return done(tripId, result.ok ? { ok: true, data: { owedSatang: result.data.owedSatang } } : result);
}
