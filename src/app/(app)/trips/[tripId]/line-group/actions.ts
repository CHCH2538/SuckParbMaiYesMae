"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { createGroupLinkCode, unlinkGroup } from "@/server/data/group-links";

const PAGE = "/trips/[tripId]/line-group";

/** The Trip creator gets a new one-time code; the old one stops working. */
export async function createGroupLinkCodeAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(createGroupLinkCode, input);
  if (result.ok) revalidatePath(PAGE, "page");
  return result.ok ? { ok: true, data: undefined } : result;
}

/** The Trip creator unlinks the Trip's LINE group chat. */
export async function unlinkGroupAction(input: unknown): Promise<ActionResult> {
  const result = await runAction(unlinkGroup, input);
  if (result.ok) revalidatePath(PAGE, "page");
  return result.ok ? { ok: true, data: undefined } : result;
}
