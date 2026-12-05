import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Authorization codes, access tokens and refresh tokens are opaque random values (SUC-29). Only a
 * hash is ever stored: a token's row ID is its sha256, cut to the 36 characters an Appwrite row ID
 * allows (144 bits). No JWTs, so there is no signing key and a Disconnect works at once.
 */

const sha256Hex = (value: string) => createHash("sha256").update(value).digest("hex");

/** 32 random bytes, base64url: 43 characters. */
export const newSecret = (): string => randomBytes(32).toString("base64url");

/** The row ID of a code or token in oauth_tokens. */
export const tokenRowId = (secret: string): string => sha256Hex(secret).slice(0, 36);

/**
 * The fixed row ID that marks a code or refresh token used. Creating it is the one atomic step that
 * spends the secret: a second create of the same ID is a 409, which means reuse. It starts with "u",
 * which no hex row ID does, so a marker can never be mistaken for a token.
 */
export const usedMarkerId = (secret: string): string => `u${sha256Hex(secret).slice(0, 35)}`;

/** RFC 7636: 43 to 128 unreserved characters. */
const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

/** PKCE with S256 only: base64url(sha256(verifier)) equals the challenge, compared in constant time. */
export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!VERIFIER.test(verifier)) return false;
  const expected = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
  const given = Buffer.from(challenge);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
