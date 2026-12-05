import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { newSecret, pkceMatches, tokenRowId, usedMarkerId } from "./tokens";

// RFC 7636 appendix B: a known verifier and its S256 challenge.
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

describe("tokens", () => {
  it("a new secret is 32 random bytes in base64url (43 characters), never the same twice", () => {
    const a = newSecret();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newSecret()).not.toBe(a);
  });

  it("a token's row ID is the first 36 hex characters of its sha256: an Appwrite row ID holds at most 36", () => {
    const id = tokenRowId("abc");
    expect(id).toHaveLength(36);
    expect(id).toBe(createHash("sha256").update("abc").digest("hex").slice(0, 36));
  });

  it("a used marker's ID is 36 characters and can never be a token's row ID (it starts with u, not hex)", () => {
    const id = usedMarkerId("abc");
    expect(id).toHaveLength(36);
    expect(id).toMatch(/^u[0-9a-f]{35}$/);
    expect(id).not.toBe(tokenRowId("abc"));
  });

  it("PKCE: the RFC 7636 verifier matches its S256 challenge", () => {
    expect(pkceMatches(VERIFIER, CHALLENGE)).toBe(true);
  });

  it("PKCE: a wrong, short, long or oddly spelled verifier does not match", () => {
    expect(pkceMatches(`${VERIFIER.slice(0, -1)}A`, CHALLENGE)).toBe(false);
    expect(pkceMatches("short", CHALLENGE)).toBe(false);
    expect(pkceMatches("a".repeat(129), CHALLENGE)).toBe(false);
    expect(pkceMatches(`${VERIFIER}!`, CHALLENGE)).toBe(false);
    // The plain method (verifier sent as the challenge) is never accepted.
    expect(pkceMatches(VERIFIER, VERIFIER)).toBe(false);
  });
});
