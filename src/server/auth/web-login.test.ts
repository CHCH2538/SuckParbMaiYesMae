import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./session", () => ({ startSession: vi.fn() }));

const { completeWebLogin } = await import("./web-login");
const { createLoginRequest } = await import("./login-request");

const ORIGIN = "https://trippuan.example";
const IOS_LINE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

afterEach(() => vi.restoreAllMocks());

/** Runs the callback and returns the result and the one line it logged. */
async function callback(query: Record<string, string>, cookieValue: string | undefined, userAgent: string | null = SAFARI) {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const result = await completeWebLogin({ origin: ORIGIN, searchParams: new URLSearchParams(query), cookieValue, userAgent });
  expect(warn).toHaveBeenCalledTimes(1);
  const line = warn.mock.calls[0]!.join(" ");
  warn.mockRestore();
  return { result, line };
}

describe("completeWebLogin: why a callback is refused (logged, no values)", () => {
  const request = createLoginRequest("/trips/t1");
  const cookie = JSON.stringify(request);

  it("names a missing cookie, and whether it came from LINE's in-app browser", async () => {
    const { result, line } = await callback({ state: request.state, code: "the-code" }, undefined, IOS_LINE);
    expect(result).toEqual({ outcome: "failed", returnTo: "/" });
    expect(line).toBe("Web sign-in refused: no-cookie (in LINE app browser: yes)");
  });

  it("names a junk cookie, a missing state and a different state", async () => {
    expect((await callback({ state: request.state, code: "c" }, "not json")).line).toContain("refused: bad-cookie");
    expect((await callback({ code: "c" }, cookie)).line).toContain("refused: no-state");
    const mismatch = await callback({ state: "x".repeat(43), code: "c" }, cookie);
    expect(mismatch.line).toBe("Web sign-in refused: state-mismatch (in LINE app browser: no)");
    expect(mismatch.result).toEqual({ outcome: "failed", returnTo: "/trips/t1" });
  });

  it("names LINE's own error code, and a callback with no code", async () => {
    const denied = await callback({ state: request.state, error: "access_denied", error_description: "user said no" }, cookie);
    expect(denied.result.outcome).toBe("cancelled");
    expect(denied.line).toBe("Web sign-in refused: line-error (LINE error access_denied) (in LINE app browser: no)");
    expect((await callback({ state: request.state, error: "<script>" }, cookie)).line).toContain("(LINE error other)");
    expect((await callback({ state: request.state }, cookie)).line).toContain("refused: no-code");
  });

  it("never logs the state, the code, the cookie or LINE's error description", async () => {
    const { line } = await callback({ state: "y".repeat(43), code: "SECRET-CODE", error_description: "PRIVATE" }, cookie);
    for (const value of [request.state, "y".repeat(43), "SECRET-CODE", "PRIVATE", request.nonce, request.codeVerifier]) {
      expect(line).not.toContain(value);
    }
  });
});
