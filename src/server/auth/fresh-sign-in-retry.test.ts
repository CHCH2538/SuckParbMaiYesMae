import { beforeEach, describe, expect, it, vi } from "vitest";

let cookie: string | undefined;
let userAgent: string | null;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === "tp_fresh_not_proven" && cookie ? { value: cookie } : undefined) }),
  headers: async () => ({ get: (name: string) => (name === "user-agent" ? userAgent : null) }),
}));
vi.mock("../env", () => ({ readAppOriginEnv: () => ({ APP_ORIGIN: "https://trippuan.example" }) }));

const { freshSignInRetryFor } = await import("./fresh-sign-in-retry");

const IN_LINE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

beforeEach(() => {
  cookie = "1";
  userAgent = IN_LINE;
});

describe("freshSignInRetryFor: the screen after a forced login came back unproven (SUC-59)", () => {
  it("inside LINE, offers this same screen in the phone's own browser: our origin, openExternalBrowser=1", async () => {
    const retry = await freshSignInRetryFor("/trips/t1/promptpay?from=settings");
    const url = new URL(retry!.openInPhoneBrowserUrl!);
    expect(url.origin).toBe("https://trippuan.example");
    expect(url.pathname).toBe("/trips/t1/promptpay");
    expect(url.searchParams.get("from")).toBe("settings");
    expect(url.searchParams.get("openExternalBrowser")).toBe("1");
  });

  it("never links off our origin, whatever screen path it is given", async () => {
    for (const screen of ["//evil.example/x", "https://evil.example/", "/\\evil.example"]) {
      const url = new URL((await freshSignInRetryFor(screen))!.openInPhoneBrowserUrl!);
      expect(url.origin).toBe("https://trippuan.example");
    }
  });

  it("outside LINE, keeps the ordinary sign-in button (no phone-browser link)", async () => {
    userAgent = SAFARI;
    expect(await freshSignInRetryFor("/account/promptpay")).toEqual({ openInPhoneBrowserUrl: null });
  });

  it("is nothing without the callback's cookie: the usual fresh sign-in screen", async () => {
    cookie = undefined;
    expect(await freshSignInRetryFor("/account/promptpay")).toBeUndefined();
    cookie = "anything-else";
    expect(await freshSignInRetryFor("/account/promptpay")).toBeUndefined();
  });
});
