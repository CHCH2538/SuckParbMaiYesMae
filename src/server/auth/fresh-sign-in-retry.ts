import "server-only";
import { cookies, headers } from "next/headers";
import { appUrl } from "../app-url";
import { FRESH_NOT_PROVEN_COOKIE, isInLineApp } from "./fresh-sign-in";
import { safeReturnTo } from "./return-to";

/** What FreshSignIn shows after an unproven forced login: the phone-browser link inside LINE, else null. */
export type FreshSignInRetry = { openInPhoneBrowserUrl: string | null };

/**
 * SUC-59 safety net. Undefined unless the last forced LINE login came back unproven (the callback's
 * httpOnly cookie, set from the verified amr). Inside the LINE app, LINE tends to auto-login, so instead
 * of the same LINE button again (a loop) the screen offers this same screen in the phone's own browser,
 * via LINE's `openExternalBrowser=1` on our APP_ORIGIN URL. It only picks a message; it grants nothing.
 */
export async function freshSignInRetryFor(screenHref: string): Promise<FreshSignInRetry | undefined> {
  if ((await cookies()).get(FRESH_NOT_PROVEN_COOKIE)?.value !== "1") return undefined;
  if (!isInLineApp((await headers()).get("user-agent"))) return { openInPhoneBrowserUrl: null };
  const url = new URL(appUrl(safeReturnTo(screenHref)));
  url.searchParams.set("openExternalBrowser", "1");
  return { openInPhoneBrowserUrl: url.toString() };
}
