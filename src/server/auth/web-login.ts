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
}): Promise<WebLoginResult> {
  const request = parseLoginRequest(params.cookieValue);
  const returnTo = request?.returnTo ?? "/";
  const state = params.searchParams.get("state");
  if (!request || !state || !sameState(state, request.state)) return { outcome: "failed", returnTo };

  if (params.searchParams.get("error")) return { outcome: "cancelled", returnTo };
  const code = params.searchParams.get("code");
  if (!code) return { outcome: "failed", returnTo };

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
