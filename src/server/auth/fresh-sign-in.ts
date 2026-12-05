import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { InvalidInputError, type Actor } from "../data/mutation";
import { safeReturnTo } from "./return-to";

/**
 * A fresh sign-in (SUC-48, SUC-59): some changes need a web session opened in the last 10 minutes by a
 * FORCED LINE login in which the person actually proved who they are. Used for changing where money is
 * paid (the Money holder's receiving account, accepting the Money holder role, your own PromptPay); meant
 * for deleting your account (SUC-54) too.
 *
 * How a session becomes fresh, all server-side:
 * 1. `freshSignInHref` -> /auth/line/start?fresh=1 saves `forceLogin` on the login request row and asks
 *    LINE for its sign-in screen (`prompt=login`). The callback never reads a flag from its own query.
 * 2. The callback verifies the ID token (nonce included) and `provesFreshLogin` needs that request's
 *    `forceLogin` AND an `amr` of pwd, lineqr or mfa. LINE's auto login (`lineautologin`) and single
 *    sign-on (`linesso`) don't count: they ask for nothing.
 * 3. Only then is the new session recorded as fresh (sign-ins.ts, keyed by a hash of the session ID).
 *    getActor sets `Actor.signedInAt` only for such a session, opened by our server (provider "server").
 *
 * What it protects against: a stolen session cookie (it can't open a new session), and someone holding
 * an unlocked phone that is signed in to LINE, as far as LINE's own sign-in screen asks them for a
 * password, a QR code from another device, or MFA.
 */
export const FRESH_SIGN_IN_MINUTES = 10;

/** LINE `amr` values that show the person proved who they are just now. Not lineautologin, not linesso. */
const PROVING_METHODS = new Set(["pwd", "lineqr", "mfa"]);

/** True when a login was forced (/start's `forceLogin`, from the server's own row) and LINE says it was proven. */
export function provesFreshLogin(forceLogin: boolean, amr: readonly string[]): boolean {
  return forceLogin && amr.some((method) => PROVING_METHODS.has(method));
}

/**
 * Safety net (SUC-59): the callback sets this httpOnly cookie when a forced login came back unproven
 * (typically auto login inside the LINE app), and clears it after a proven one. It only picks which
 * message FreshSignIn shows (open the phone's browser instead); it grants nothing, so a forged one is harmless.
 */
export const FRESH_NOT_PROVEN_COOKIE = "tp_fresh_not_proven";
export const FRESH_NOT_PROVEN_MAX_AGE_SECONDS = FRESH_SIGN_IN_MINUTES * 60;

/** LINE's in-app browser names itself `Line/<version>` in its user agent. */
export const isInLineApp = (userAgent: string | null | undefined): boolean => /\bLine\//.test(userAgent ?? "");

/** The issue code a mutation refuses with when the sign-in is too old. */
export const FRESH_SIGN_IN_ISSUE = "reauth";

/**
 * THE check: true when the actor's session is a fresh one (see above) that opened less than 10 minutes
 * ago. Never for an actor with no `signedInAt` (an ordinary session, the bot, a connection).
 */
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
