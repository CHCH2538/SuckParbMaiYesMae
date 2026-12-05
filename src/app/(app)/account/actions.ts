"use server";

import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { endSession } from "@/server/auth/session";
import { runAction } from "@/server/data";
import { deleteAccount } from "@/server/data/account-delete";

/**
 * SUC-54: the signed-in person deletes their own account. Sends only the typed `confirm`, which
 * deleteAccount checks again with matchesDeletePhrase, with the fresh sign-in and the blockers. Whose
 * account it is comes from the session only. Done: the cookie goes and the person sees /account-deleted.
 */
export async function deleteAccountAction(_state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const confirm = formData.get("confirm");
  const result = await runAction(deleteAccount, { confirm: typeof confirm === "string" ? confirm : "" });
  if (!result.ok) return result;
  await endSession();
  redirect("/account-deleted");
}
