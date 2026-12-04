"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { removeMyPromptPay, setMyPromptPay } from "@/server/data/account-promptpay";
import { doneHrefOf, fromTripOf } from "./hrefs";

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() ? value : undefined;
};

/**
 * SUC-38: the actor sets or changes their own PromptPay, typed (`promptPayId`) or the text of their own
 * bank QR (`promptPayQr`), never logged. Whose it is comes from the session only. The page binds `from`
 * (the Trip whose Members screen opened it); it comes back from the browser, so it only picks a page.
 */
export async function setMyPromptPayAction(from: string | undefined, _state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const result = await runAction(setMyPromptPay, { promptPayId: field(formData, "promptPayId"), promptPayQr: field(formData, "promptPayQr") });
  if (!result.ok) return result;
  revalidatePath("/account/promptpay");
  redirect(doneHrefOf(fromTripOf(from), result.data));
}

/** SUC-38: the actor removes their own PromptPay. Reads nothing from the form (state and FormData are ignored). */
export async function removeMyPromptPayAction(from: string | undefined): Promise<ActionResult> {
  const result = await runAction(removeMyPromptPay, {});
  if (!result.ok) return result;
  revalidatePath("/account/promptpay");
  redirect(doneHrefOf(fromTripOf(from), "removed"));
}
