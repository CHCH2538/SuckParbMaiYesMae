import "server-only";
import { timingSafeEqual } from "node:crypto";
import { tablesDb } from "../data/db";
import type { MutationContext } from "../data/mutation";
import { dropPendingSignIn, getPendingSignIn, saveLoginRequest, savePendingSignIn, takeLoginRequest, takePendingSignIn } from "../data/sign-ins";
import { readLineLoginEnv } from "../env";
import { buildAuthorizeUrl, exchangeCode, verifyIdToken, type LineProfile } from "./line";
import { codeChallengeFor, createLoginRequest } from "./login-request";
import { safeReturnTo } from "./return-to";
import { startSession } from "./session";

export const CALLBACK_PATH = "/auth/line/callback";

type Db = MutationContext["db"];

/**
 * Step 1: where to send the browser, and the cookie that binds this attempt to this browser. The
 * request itself (nonce, PKCE verifier, returnTo) is kept server-side under a hash of the state: LINE's
 * in-app browser on iOS can hop to the LINE app and return in a browser without this cookie.
 * `forceLogin`: a fresh sign-in (fresh-sign-in.ts), LINE shows its sign-in screen even if already signed in.
 */
export async function beginWebLogin(origin: string, returnTo: unknown, db: Db = tablesDb(), options: { forceLogin?: boolean } = {}) {
  const { LINE_LOGIN_CHANNEL_ID } = readLineLoginEnv();
  const request = createLoginRequest(typeof returnTo === "string" ? returnTo : "/");
  await saveLoginRequest(db, request.state, { nonce: request.nonce, codeVerifier: request.codeVerifier, returnTo: request.returnTo });
  const authorizeUrl = buildAuthorizeUrl({
    channelId: LINE_LOGIN_CHANNEL_ID,
    redirectUri: new URL(CALLBACK_PATH, origin).toString(),
    state: request.state,
    nonce: request.nonce,
    codeChallenge: codeChallengeFor(request.codeVerifier),
    forceLogin: options.forceLogin,
  });
  return { authorizeUrl, cookieValue: request.state };
}

export type WebLoginResult =
  | { outcome: "signed-in"; returnTo: string }
  /** Verified, but the /start cookie didn't come back: the person confirms who they are first. */
  | { outcome: "confirm"; pendingId: string }
  | { outcome: "cancelled" | "failed"; returnTo: string };

/** Why a callback was turned away before the token exchange. Logged by name, never with a value. */
export type CallbackRefusal = "no-state" | "unknown-state" | "line-error" | "no-code";

function sameState(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** LINE's error codes are a short fixed vocabulary (OAuth 2.0); anything else is logged as "other". */
const lineErrorCode = (value: string) => (/^[a-z_]{1,40}$/.test(value) ? value : "other");

/** Whether the request came from LINE's in-app browser ("yes"/"no" only; the user agent is never logged). */
const inLineApp = (userAgent: string | null) => (/\bLine\//.test(userAgent ?? "") ? "yes" : "no");

export type CallbackDeps = {
  db: Db;
  /** Opens the session (sets the session cookie). */
  startSession(profile: LineProfile): Promise<void>;
  /** Trades the code and verifies the ID token: LINE's two calls. */
  verify(input: { code: string; redirectUri: string; codeVerifier: string; nonce: string }): Promise<LineProfile>;
};

async function verifyWithLine(input: { code: string; redirectUri: string; codeVerifier: string; nonce: string }): Promise<LineProfile> {
  const env = readLineLoginEnv();
  const idToken = await exchangeCode({
    channelId: env.LINE_LOGIN_CHANNEL_ID,
    channelSecret: env.LINE_LOGIN_CHANNEL_SECRET,
    code: input.code,
    redirectUri: input.redirectUri,
    codeVerifier: input.codeVerifier,
  });
  return verifyIdToken({ idToken, channelId: env.LINE_LOGIN_CHANNEL_ID, nonce: input.nonce });
}

const defaultDeps = (): CallbackDeps => ({ db: tablesDb(), startSession, verify: verifyWithLine });

/**
 * Step 2: LINE sent the browser back. The state must name a login request this server made in the
 * last 10 minutes, used once. The code is traded and the ID token verified with that request's
 * verifier and nonce. With this browser's /start cookie, the session opens. Without it (the LINE-app hop
 * drops it; a retry leaves a newer one), the person confirms their LINE name first: a stranger's
 * callback link can't sign them in to the stranger's account unnoticed (login CSRF).
 */
export async function completeWebLogin(
  params: { origin: string; searchParams: URLSearchParams; cookieValue: string | undefined; userAgent?: string | null },
  deps: CallbackDeps = defaultDeps(),
): Promise<WebLoginResult> {
  const { searchParams } = params;
  const userAgent = params.userAgent ?? null;
  const state = searchParams.get("state");
  if (!state) return refuse("no-state", "/");
  const request = await takeLoginRequest(deps.db, state);
  if (!request) return refuse("unknown-state", "/");
  const returnTo = safeReturnTo(request.returnTo);

  if (searchParams.get("error")) return refuse("line-error", returnTo, "cancelled");
  const code = searchParams.get("code");
  if (!code) return refuse("no-code", returnTo);
  // Only this attempt's own cookie opens a session straight away. A missing one, or a retry's newer one,
  // goes through the confirm screen.
  const cookie = !params.cookieValue ? "no-cookie" : sameState(params.cookieValue, state) ? "match" : "other-attempt";

  let profile: LineProfile;
  try {
    profile = await deps.verify({ code, redirectUri: new URL(CALLBACK_PATH, params.origin).toString(), codeVerifier: request.codeVerifier, nonce: request.nonce });
  } catch (error) {
    // The redirect origin is public and must match the one /start sent to LINE (same request host).
    console.error("Web sign-in failed:", error instanceof Error ? error.message : "unknown error", `(redirect origin ${new URL(params.origin).origin})`);
    return { outcome: "failed", returnTo };
  }

  if (cookie === "match") {
    await deps.startSession(profile);
    return { outcome: "signed-in", returnTo };
  }
  console.warn(`Web sign-in fallback used: ${cookie} (in LINE app browser: ${inLineApp(userAgent)})`);
  const pendingId = await savePendingSignIn(deps.db, { ...profile, returnTo });
  return { outcome: "confirm", pendingId };

  function refuse(reason: CallbackRefusal, to: string, outcome: "cancelled" | "failed" = "failed"): WebLoginResult {
    const error = searchParams.get("error");
    console.warn(
      `Web sign-in refused: ${reason}${error ? ` (LINE error ${lineErrorCode(error)})` : ""} (in LINE app browser: ${inLineApp(userAgent)})`,
    );
    return { outcome, returnTo: to };
  }
}

// ---------------------------------------------------------------- "continue as <name>"

/** A pending ID is 128 random bits in hex (sign-ins.ts); anything else is never looked up. */
const isPendingId = (value: string | undefined): value is string => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);

/** The name to show on the confirm screen, or null when there is nothing to confirm. */
export async function readPendingSignIn(pendingId: string | undefined, db: Db = tablesDb()): Promise<{ displayName: string } | null> {
  if (!isPendingId(pendingId)) return null;
  const pending = await getPendingSignIn(db, pendingId);
  return pending && { displayName: pending.displayName };
}

/** The person confirmed it is them: opens the session once. Where to go next, or null when it's gone. */
export async function confirmPendingSignIn(
  pendingId: string | undefined,
  deps: Pick<CallbackDeps, "db" | "startSession"> = defaultDeps(),
): Promise<string | null> {
  if (!isPendingId(pendingId)) return null;
  const pending = await takePendingSignIn(deps.db, pendingId);
  if (!pending) return null;
  await deps.startSession({ lineUserId: pending.lineUserId, displayName: pending.displayName, pictureUrl: pending.pictureUrl });
  return safeReturnTo(pending.returnTo);
}

/** "Not me": the pending sign-in goes, and no session is opened. */
export async function declinePendingSignIn(pendingId: string | undefined, db: Db = tablesDb()): Promise<void> {
  if (isPendingId(pendingId)) await dropPendingSignIn(db, pendingId);
}
