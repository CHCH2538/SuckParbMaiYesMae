import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { InvalidInputError, type Actor } from "../data/mutation";
import { safeReturnTo } from "./return-to";

/**
 * A fresh sign-in (SUC-48): some changes need a web session opened through LINE in the last 10 minutes.
 * First used for changing where money is paid (the Money holder's receiving account, accepting the Money
 * holder role, your own PromptPay); also meant for deleting your account (SUC-54).
 *
 * What it protects against: a STOLEN SESSION COOKIE only. Whoever holds an old cookie can't open a new
 * session without the person's LINE. It does NOT protect against someone holding the person's unlocked
 * phone: any new session counts, and LINE's auto login opens one without asking for anything. Proving
 * a forced LINE login is SUC-59.
 *
 * Fresh means the web session itself opened in the window (`Actor.signedInAt`, from Appwrite). Going
 * through `freshSignInHref` asks LINE to show its sign-in screen even when the person is already signed
 * in to LINE (`prompt=login`), then opens a new session.
 */
export const FRESH_SIGN_IN_MINUTES = 10;

/** The issue code a mutation refuses with when the sign-in is too old. */
export const FRESH_SIGN_IN_ISSUE = "reauth";

/** True when the actor's web session opened less than 10 minutes ago. Never for an actor with no sign-in time. */
export function isFreshSignIn(actor: Actor | null, now: number = Date.now()): boolean {
  const signedAt = actor?.signedInAt ? Date.parse(actor.signedInAt) : Number.NaN;
  return Number.isFinite(signedAt) && now - signedAt < FRESH_SIGN_IN_MINUTES * 60_000;
}

/** For a mutation's authorize or run: refuses a stale sign-in with the `reauth` issue (runAction returns it). */
export function requireFreshSignIn(actor: Actor | null, mutation: string, now: number = Date.now()): void {
  if (!isFreshSignIn(actor, now)) throw new InvalidInputError(mutation, [{ path: "signIn", code: FRESH_SIGN_IN_ISSUE }]);
}

/** For a Server Action: true when the change was refused only because the sign-in is too old. */
export function needsFreshSignIn(result: ActionResult<unknown>): boolean {
  return !result.ok && result.error === "invalid" && result.issues.some((issue) => issue.code === FRESH_SIGN_IN_ISSUE);
}

/**
 * Where to send someone for a fresh LINE sign-in, coming back to `returnTo` (same-site paths only:
 * anything else, or the sign-in page, comes back to "/"). /auth/line/start and the callback check it again.
 */
export function freshSignInHref(returnTo: string): string {
  return `/auth/line/start?${new URLSearchParams({ returnTo: safeReturnTo(returnTo), fresh: "1" })}`;
}
