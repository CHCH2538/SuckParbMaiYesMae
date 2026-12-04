"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { createInviteLink, turnOffInviteLink } from "@/server/data/invites";

const INVITE_PAGE = "/trips/[tripId]/invite";

/** S04: the Trip creator makes a new invite link; the old one stops working. */
export async function createInviteLinkAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(createInviteLink, input);
  if (result.ok) revalidatePath(INVITE_PAGE, "page");
  return result.ok ? { ok: true, data: undefined } : result;
}

/** S04: the Trip creator turns the invite link off. */
export async function turnOffInviteLinkAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(turnOffInviteLink, input);
  if (result.ok) revalidatePath(INVITE_PAGE, "page");
  return result.ok ? { ok: true, data: undefined } : result;
}
