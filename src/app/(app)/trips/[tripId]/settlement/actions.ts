"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { markTransferReceived, markTransferSent, startSettlement } from "@/server/data/settlement";
import type { SettlementActionResult } from "./_components/types";

// SUC-27 Settlement. The page binds tripId; bound values come back from the browser, so the data layer
// checks them like any other input. The sheet's forms send only `transferId` and `version`: who pays
// whom and how much always come from the server's own working out, never the form.

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

/** Every Trip screen reads the Settlement again. */
const saved = () => revalidatePath("/trips/[tripId]", "layout");

/** "เริ่มเคลียร์เงิน" (S06c): the Trip creator or the Money holder. The form sends nothing the server reads. */
export async function startSettlementAction(tripId: string): Promise<ActionResult> {
  const result = await runAction(startSettlement, { tripId });
  if (!result.ok) return result;
  saved();
  return { ok: true, data: undefined };
}

/** A refusal the sheet has its own line for (`changed`, `closed`); anything else as it is. */
function refused(result: Exclude<ActionResult<unknown>, { ok: true }>): SettlementActionResult {
  if (result.error !== "invalid") return result;
  if (result.issues.some((i) => i.path === "version" && i.code === "changed")) return { ok: false, error: "changed" };
  if (result.issues.some((i) => i.path === "trip" && i.code === "closed")) return { ok: false, error: "closed" };
  return result;
}

async function onTransfer(mutation: typeof markTransferSent | typeof markTransferReceived, tripId: string, formData: FormData): Promise<SettlementActionResult> {
  const result = await runAction(mutation, { tripId, transferId: text(formData, "transferId"), version: text(formData, "version") });
  if (!result.ok) return refused(result);
  saved();
  return { ok: true, data: undefined };
}

/** S15 "โอนแล้ว": the payer's heads-up. FormData `transferId`, `version`. */
export async function markTransferSentAction(tripId: string, _state: SettlementActionResult | null, formData: FormData): Promise<SettlementActionResult> {
  return onTransfer(markTransferSent, tripId, formData);
}

/** S15 "ได้รับแล้ว": the receiver closes the transfer. FormData `transferId`, `version`. */
export async function receiveTransferAction(tripId: string, _state: SettlementActionResult | null, formData: FormData): Promise<SettlementActionResult> {
  return onTransfer(markTransferReceived, tripId, formData);
}
