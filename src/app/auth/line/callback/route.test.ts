import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WebLoginResult } from "@/server/auth/web-login";

let result: WebLoginResult;
vi.mock("@/server/auth/web-login", () => ({ completeWebLogin: async () => result }));

const { GET } = await import("./route");
const { FRESH_NOT_PROVEN_COOKIE } = await import("@/server/auth/fresh-sign-in");

const callback = (query = "state=s&code=c") => GET(new NextRequest(`https://trippuan.example/auth/line/callback?${query}`));
const notProvenCookie = (response: Response) =>
  response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${FRESH_NOT_PROVEN_COOKIE}=`));

beforeEach(() => {
  result = { outcome: "signed-in", returnTo: "/trips/t1/promptpay", freshNotProven: false };
});

describe("LINE callback: remembering a forced login that came back unproven (SUC-59 safety net)", () => {
  it("sets a short-lived httpOnly cookie when the verified result says so, on sign-in and on the confirm hop", async () => {
    for (const outcome of [
      { outcome: "signed-in", returnTo: "/trips/t1/promptpay", freshNotProven: true },
      { outcome: "confirm", pendingId: "p1", freshNotProven: true },
    ] as const) {
      result = outcome;
      const cookie = notProvenCookie(await callback());
      expect(cookie).toMatch(/^tp_fresh_not_proven=1;/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/Max-Age=600/);
      expect(cookie).toMatch(/Path=\//);
    }
  });

  it("clears it after a proven sign-in", async () => {
    expect(notProvenCookie(await callback())).toMatch(/^tp_fresh_not_proven=;.*(Max-Age=0|Expires=Thu, 01 Jan 1970)/i);
  });

  it("never sets it from the callback's own query", async () => {
    const cookie = notProvenCookie(await callback("state=s&code=c&freshNotProven=1&tp_fresh_not_proven=1"));
    expect(cookie).not.toMatch(/^tp_fresh_not_proven=1/);
  });

  it("leaves it alone when the sign-in failed", async () => {
    result = { outcome: "failed", returnTo: "/" };
    expect(notProvenCookie(await callback())).toBeUndefined();
  });
});
