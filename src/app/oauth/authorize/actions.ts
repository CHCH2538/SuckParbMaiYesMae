"use server";

import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { getActor } from "@/server/auth/session";
import { runAction } from "@/server/data";
import type { RawParams } from "@/server/oauth/authorization-request";
import { allowClaude, denyRedirect } from "@/server/data/claude-grants";

/**
 * SUC-29 Allow. `params` is bound by the page but comes back from the browser, so allowClaude checks
 * every one again (client, exact redirect URI, PKCE S256, scope, resource) before any code exists.
 * Who it is for comes from the session only. Only the write tick box is read from the form.
 */
export async function allowAction(params: unknown, _state: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const result = await runAction(allowClaude, { params, write: formData.get("write") === "on" });
  if (!result.ok) return result;
  redirect(result.data);
}

/**
 * SUC-29 Deny: access_denied to the redirect URI only once it is checked to be the client's own.
 * Signed-in people only, like the page: otherwise anyone could make the server fetch client metadata.
 */
export async function denyAction(params: unknown): Promise<ActionResult> {
  if (!(await getActor())) return { ok: false, error: "forbidden" };
  const url = typeof params === "object" && params !== null ? await denyRedirect(params as RawParams) : null;
  if (!url) return { ok: false, error: "invalid", issues: [{ path: "request", code: "invalid_request" }] };
  redirect(url);
}
