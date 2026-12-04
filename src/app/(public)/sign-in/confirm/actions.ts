"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PENDING_SIGN_IN_COOKIE, PENDING_SIGN_IN_PATH } from "@/server/auth/login-request";
import { confirmPendingSignIn, declinePendingSignIn } from "@/server/auth/web-login";

/**
 * Server Actions (POST with Next's same-origin check). The pending ID comes only from the httpOnly
 * cookie the callback set in this browser, never from the form.
 */
async function takePendingCookie(): Promise<string | undefined> {
  const jar = await cookies();
  const pendingId = jar.get(PENDING_SIGN_IN_COOKIE)?.value;
  jar.delete({ name: PENDING_SIGN_IN_COOKIE, path: PENDING_SIGN_IN_PATH });
  return pendingId;
}

export async function confirmSignIn() {
  const returnTo = await confirmPendingSignIn(await takePendingCookie());
  redirect(returnTo ?? "/sign-in?error=failed");
}

export async function declineSignIn() {
  await declinePendingSignIn(await takePendingCookie());
  redirect("/sign-in?error=cancelled");
}
