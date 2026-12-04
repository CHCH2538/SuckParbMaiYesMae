import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { safeReturnTo } from "./return-to";

/** One web sign-in attempt, kept in a short-lived httpOnly cookie between /start and /callback. */
export type LoginRequest = { state: string; nonce: string; codeVerifier: string; returnTo: string };

export const LOGIN_REQUEST_COOKIE = "tp_line_login";
export const LOGIN_REQUEST_MAX_AGE_SECONDS = 600;

const random = () => randomBytes(32).toString("base64url");

export function codeChallengeFor(codeVerifier: string): string {
  return createHash("sha256").update(codeVerifier).digest("base64url");
}

export function createLoginRequest(returnTo: string): LoginRequest {
  return { state: random(), nonce: random(), codeVerifier: random(), returnTo: safeReturnTo(returnTo) };
}

const loginRequestSchema = z.object({
  state: z.string().min(32),
  nonce: z.string().min(32),
  codeVerifier: z.string().min(43),
  returnTo: z.string(),
});

export function parseLoginRequest(cookieValue: string | undefined): LoginRequest | null {
  if (!cookieValue) return null;
  try {
    const parsed = loginRequestSchema.safeParse(JSON.parse(cookieValue));
    return parsed.success ? { ...parsed.data, returnTo: safeReturnTo(parsed.data.returnTo) } : null;
  } catch {
    return null;
  }
}
