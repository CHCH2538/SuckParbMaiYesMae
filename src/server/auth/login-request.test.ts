import { describe, expect, it } from "vitest";
import { codeChallengeFor, createLoginRequest } from "./login-request";

describe("login request", () => {
  it("derives the PKCE S256 challenge (RFC 7636 appendix B)", () => {
    expect(codeChallengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });

  it("creates fresh random state, nonce and verifier each time", () => {
    const a = createLoginRequest("/x");
    const b = createLoginRequest("/x");
    expect(a.state).not.toBe(b.state);
    expect(a.nonce).not.toBe(b.nonce);
    expect(a.codeVerifier).not.toBe(b.codeVerifier);
    expect(a.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
    expect(a.returnTo).toBe("/x");
  });
});
