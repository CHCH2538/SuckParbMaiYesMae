import { describe, expect, it } from "vitest";
import { InvalidInputError } from "../data/mutation";
import { FRESH_SIGN_IN_MINUTES, freshSignInHref, isFreshSignIn, needsFreshSignIn, provesFreshLogin, requireFreshSignIn } from "./fresh-sign-in";
import { safeReturnTo } from "./return-to";

const NOW = Date.parse("2026-12-05T12:00:00.000Z");
const signedIn = (minutesAgo: number) => ({
  userId: "U0123456789abcdef0123456789abcdef",
  name: "ต้น",
  signedInAt: new Date(NOW - minutesAgo * 60_000).toISOString(),
});

describe("isFreshSignIn (SUC-48)", () => {
  it("is fresh for a LINE sign-in under 10 minutes old, stale from 10 minutes", () => {
    expect(FRESH_SIGN_IN_MINUTES).toBe(10);
    expect(isFreshSignIn(signedIn(0), NOW)).toBe(true);
    expect(isFreshSignIn(signedIn(9), NOW)).toBe(true);
    expect(isFreshSignIn(signedIn(10), NOW)).toBe(false);
    expect(isFreshSignIn(signedIn(11), NOW)).toBe(false);
  });

  it("is never fresh without a sign-in time (the bot, a connection) or a person", () => {
    expect(isFreshSignIn({ userId: "U0123456789abcdef0123456789abcdef", name: "ต้น" }, NOW)).toBe(false);
    expect(isFreshSignIn({ userId: "U0123456789abcdef0123456789abcdef", name: "ต้น", signedInAt: "not a date" }, NOW)).toBe(false);
    expect(isFreshSignIn(null, NOW)).toBe(false);
  });
});

describe("requireFreshSignIn", () => {
  it("passes a fresh sign-in and refuses a stale one with the reauth code, naming the change", () => {
    expect(() => requireFreshSignIn(signedIn(9), "changeReceivingAccount", NOW)).not.toThrow();
    const error = (() => {
      try {
        requireFreshSignIn(signedIn(11), "changeReceivingAccount", NOW);
      } catch (e) {
        return e;
      }
    })();
    expect(error).toBeInstanceOf(InvalidInputError);
    expect((error as InvalidInputError).message).toContain("changeReceivingAccount");
    expect((error as InvalidInputError).issues).toEqual([{ path: "signIn", code: "reauth" }]);
  });
});

describe("needsFreshSignIn", () => {
  it("spots the reauth refusal in an action result, and nothing else", () => {
    expect(needsFreshSignIn({ ok: false, error: "invalid", issues: [{ path: "signIn", code: "reauth" }] })).toBe(true);
    expect(needsFreshSignIn({ ok: false, error: "invalid", issues: [{ path: "promptPayId", code: "same" }] })).toBe(false);
    expect(needsFreshSignIn({ ok: false, error: "forbidden" })).toBe(false);
    expect(needsFreshSignIn({ ok: true, data: undefined })).toBe(false);
  });
});

describe("freshSignInHref", () => {
  const returnToOf = (href: string) => new URL(href, "https://trippuan.example").searchParams.get("returnTo");

  it("goes to the LINE start route, forced, and comes back to the same screen", () => {
    const href = freshSignInHref("/trips/t1/promptpay?from=settings");
    const url = new URL(href, "https://trippuan.example");
    expect(url.pathname).toBe("/auth/line/start");
    expect(url.searchParams.get("fresh")).toBe("1");
    // What /start and the callback do with it: still the same on-site screen.
    expect(safeReturnTo(returnToOf(href))).toBe("/trips/t1/promptpay?from=settings");
  });

  it.each(["https://evil.example/x", "//evil.example/x", "/\\evil.example", "/sign-in?returnTo=//evil.example"])(
    "never carries an off-site or looping returnTo: %s",
    (unsafe) => {
      expect(returnToOf(freshSignInHref(unsafe))).toBe("/");
    },
  );
});

describe("provesFreshLogin (SUC-59)", () => {
  it("is true only for a forced login whose method LINE reports as a password, a QR code or MFA", () => {
    expect(provesFreshLogin(true, ["pwd"])).toBe(true);
    expect(provesFreshLogin(true, ["lineqr"])).toBe(true);
    expect(provesFreshLogin(true, ["mfa"])).toBe(true);
    expect(provesFreshLogin(true, ["linesso", "mfa"])).toBe(true);
  });

  it("is false for auto login, single sign-on, no method, or a login that wasn't forced", () => {
    expect(provesFreshLogin(true, ["lineautologin"])).toBe(false);
    expect(provesFreshLogin(true, ["linesso"])).toBe(false);
    expect(provesFreshLogin(true, [])).toBe(false);
    expect(provesFreshLogin(false, ["pwd"])).toBe(false);
  });
});
