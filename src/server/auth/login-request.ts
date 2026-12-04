import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { safeReturnTo } from "./return-to";

/** One web sign-in attempt. Kept server-side (sign-ins.ts); the browser keeps only its state, in a cookie. */
export type LoginRequest = { state: string; nonce: string; codeVerifier: string; returnTo: string };

/** Holds the attempt's OAuth state: binds the attempt to the browser that started it. */
export const LOGIN_REQUEST_COOKIE = "tp_line_login";
export const LOGIN_REQUEST_MAX_AGE_SECONDS = 600;
/** Holds the pending sign-in ID (a secret) between the callback and the "continue as" screen. */
export const PENDING_SIGN_IN_COOKIE = "tp_line_pending";
/** The "continue as" page; the cookie is scoped to /auth/line, which covers the page and its POST. */
export const PENDING_SIGN_IN_PAGE = "/auth/line/confirm";
export const PENDING_SIGN_IN_COOKIE_PATH = "/auth/line";
export const PENDING_SIGN_IN_MAX_AGE_SECONDS = 300;

const random = () => randomBytes(32).toString("base64url");

export function codeChallengeFor(codeVerifier: string): string {
  return createHash("sha256").update(codeVerifier).digest("base64url");
}

export function createLoginRequest(returnTo: string): LoginRequest {
  return { state: random(), nonce: random(), codeVerifier: random(), returnTo: safeReturnTo(returnTo) };
}
