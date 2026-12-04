"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { approveClaim, rejectClaim } from "@/server/data/claims";
import { addNameOnlyMember, bringBackMember, markMemberLeft, removeMember } from "@/server/data/members";
import type { Mutation } from "@/server/data/mutation";
import {
  acceptMoneyHolder,
  cancelMoneyHolderRequest,
  declineMoneyHolderRequest,
  proposeMoneyHolder,
} from "@/server/data/pool-wallets";

/** Runs a mutation, refreshes the Members page and the Trip home, and returns a plain result. */
async function run(mutation: Mutation<unknown>, input: unknown): Promise<ActionResult> {
  const result = await runAction(mutation, input);
  if (!result.ok) return result;
  revalidatePath("/trips/[tripId]/members", "page");
  revalidatePath("/trips/[tripId]", "page");
  return { ok: true, data: undefined };
}

/** S16: the Trip creator adds a Name-only Member. */
export const addNameOnlyMemberAction = async (input: unknown) => run(addNameOnlyMember, input);

/** S16 Member sheet: the Trip creator removes a Member with nothing recorded. */
export const removeMemberAction = async (input: unknown) => run(removeMember, input);

/** S16 Member sheet: the Trip creator asks a Member to become Money holder. */
export const proposeMoneyHolderAction = async (input: unknown) => run(proposeMoneyHolder, input);

/** S16 Member sheet: the Trip creator withdraws the request. */
export const cancelMoneyHolderRequestAction = async (input: unknown) => run(cancelMoneyHolderRequest, input);

/** S16 prompt: the asked Member accepts with their own PromptPay ID. */
export const acceptMoneyHolderAction = async (input: unknown) => run(acceptMoneyHolder, input);

/** S16 prompt: the asked Member says no. */
export const declineMoneyHolderRequestAction = async (input: unknown) => run(declineMoneyHolderRequest, input);

/** S16: the Trip creator OKs a claim on a Name-only Member with money recorded. */
export const approveClaimAction = async (input: unknown) => run(approveClaim, input);

/** S16: the Trip creator turns that claim down. */
export const rejectClaimAction = async (input: unknown) => run(rejectClaim, input);

/** The Member sheet's form fields: `tripId` and `memberId`. */
const memberFields = (formData: FormData) => ({ tripId: formData.get("tripId"), memberId: formData.get("memberId") });

/** SUC-26 Member sheet: the Trip creator records that a Member with money recorded left the Trip. */
export const markMemberLeftAction = async (_state: ActionResult | null, formData: FormData) => run(markMemberLeft, memberFields(formData));

/** SUC-26 Member sheet: the Trip creator brings a Left member back. */
export const bringBackMemberAction = async (_state: ActionResult | null, formData: FormData) => run(bringBackMember, memberFields(formData));
