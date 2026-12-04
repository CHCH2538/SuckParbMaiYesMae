"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { addNameOnlyMember, removeMember } from "@/server/data/members";
import { changeMoneyHolder } from "@/server/data/pool-wallets";

const MEMBERS_PAGE = "/trips/[tripId]/members";

/** S16: the Trip creator adds a name-only Member. */
export async function addNameOnlyMemberAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(addNameOnlyMember, input);
  if (result.ok) revalidatePath(MEMBERS_PAGE, "page");
  return result.ok ? { ok: true, data: undefined } : result;
}

/** S16 Member sheet: the Trip creator removes a Member with nothing recorded. */
export async function removeMemberAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(removeMember, input);
  if (result.ok) revalidatePath(MEMBERS_PAGE, "page");
  return result.ok ? { ok: true, data: undefined } : result;
}

/** S16 Member sheet: the Trip creator makes a Member the Money holder, with their PromptPay ID. */
export async function changeMoneyHolderAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(changeMoneyHolder, input);
  if (result.ok) revalidatePath(MEMBERS_PAGE, "page");
  return result.ok ? { ok: true, data: undefined } : result;
}
