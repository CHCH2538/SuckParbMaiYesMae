import "server-only";
import { timingSafeEqual } from "node:crypto";
import { readLineLoginEnv } from "../env";
import { buildAuthorizeUrl, exchangeCode, verifyIdToken } from "./line";
import { codeChallengeFor, createLoginRequest, parseLoginRequest } from "./login-request";
import { startSession } from "./session";

export const CALLBACK_PATH = "/auth/line/callback";

/** Step 1: where to send the browser, and the cookie that remembers this attempt. */
export function beginWebLogin(origin: string, returnTo: unknown) {
  const { LINE_LOGIN_CHANNEL_ID } = readLineLoginEnv();
  const request = createLoginRequest(typeof returnTo === "string" ? returnTo : "/");
  const authorizeUrl = buildAuthorizeUrl({
    channelId: LINE_LOGIN_CHANNEL_ID,
    redirectUri: new URL(CALLBACK_PATH, origin).toString(),
    state: request.state,
    nonce: request.nonce,
    codeChallenge: codeChallengeFor(request.codeVerifier),
  });
  return { authorizeUrl, cookieValue: JSON.stringify(request) };
}

export type WebLoginResult =
  | { outcome: "signed-in"; returnTo: string }
  | { outcome: "cancelled" | "failed"; returnTo: string };

/** Why a callback was turned away before the token exchange. Logged by name, never with a value. */
export type CallbackRefusal = "no-cookie" | "bad-cookie" | "no-state" | "state-mismatch" | "line-error" | "no-code";

/** LINE's error codes are a short fixed vocabulary (OAuth 2.0); anything else is logged as "other". */
const lineErrorCode = (value: string) => (/^[a-z_]{1,40}$/.test(value) ? value : "other");

/**
 * One line per refused callback: the reason, LINE's error code when it sent one, and whether the
 * request came from LINE's in-app browser (where the start cookie may not survive the hop to the
 * LINE app and back). No state, code, cookie or user value is ever logged.
 */
function logRefusal(reason: CallbackRefusal, searchParams: URLSearchParams, userAgent: string | null) {
  const error = searchParams.get("error");
  const inLine = /\bLine\//.test(userAgent ?? "");
  console.warn(
    `Web sign-in refused: ${reason}${error ? ` (LINE error ${lineErrorCode(error)})` : ""} (in LINE app browser: ${inLine ? "yes" : "no"})`,
  );
}

function sameState(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Step 2: LINE sent the browser back. Checks state, trades the code, verifies the ID token, opens a session. */
export async function completeWebLogin(params: {
  origin: string;
  searchParams: URLSearchParams;
  cookieValue: string | undefined;
  userAgent?: string | null;
}): Promise<WebLoginResult> {
  const { searchParams } = params;
  const request = parseLoginRequest(params.cookieValue);
  const returnTo = request?.returnTo ?? "/";
  const state = searchParams.get("state");
  const refuse = (reason: CallbackRefusal, outcome: "cancelled" | "failed" = "failed"): WebLoginResult => {
    logRefusal(reason, searchParams, params.userAgent ?? null);
    return { outcome, returnTo };
  };
  if (!params.cookieValue) return refuse("no-cookie");
  if (!request) return refuse("bad-cookie");
  if (!state) return refuse("no-state");
  if (!sameState(state, request.state)) return refuse("state-mismatch");

  if (searchParams.get("error")) return refuse("line-error", "cancelled");
  const code = searchParams.get("code");
  if (!code) return refuse("no-code");

  try {
    const env = readLineLoginEnv();
    const idToken = await exchangeCode({
      channelId: env.LINE_LOGIN_CHANNEL_ID,
      channelSecret: env.LINE_LOGIN_CHANNEL_SECRET,
      code,
      redirectUri: new URL(CALLBACK_PATH, params.origin).toString(),
      codeVerifier: request.codeVerifier,
    });
    const profile = await verifyIdToken({ idToken, channelId: env.LINE_LOGIN_CHANNEL_ID, nonce: request.nonce });
    await startSession(profile);
    return { outcome: "signed-in", returnTo };
  } catch (error) {
    // The redirect origin is public and must match the one /start sent to LINE (same request host).
    console.error("Web sign-in failed:", error instanceof Error ? error.message : "unknown error", `(redirect origin ${new URL(params.origin).origin})`);
    return { outcome: "failed", returnTo };
  }
}
