"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/server/data";
import { disconnectClaude } from "@/server/data/claude-grants";

/**
 * SUC-29 Disconnect. The grant ID comes from the form; disconnectClaude allows it only for the
 * signed-in person's own connection. Its tokens stop working at once.
 */
export async function disconnectClaudeAction(_state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const result = await runAction(disconnectClaude, { grantId: formData.get("grantId") });
  if (result.ok) revalidatePath("/account/claude");
  return result.ok ? { ok: true, data: undefined } : result;
}
