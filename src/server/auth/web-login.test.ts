import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import type { LineProfile } from "./line";

vi.mock("./session", () => ({ startSession: vi.fn() }));
vi.mock("../env", () => ({ readLineLoginEnv: () => ({ LINE_LOGIN_CHANNEL_ID: "1234567890", LINE_LOGIN_CHANNEL_SECRET: "x".repeat(32) }) }));

const { beginWebLogin, completeWebLogin, confirmPendingSignIn, declinePendingSignIn, readPendingSignIn, SignInStartLimitedError } = await import("./web-login");
const { SIGN_IN_STARTS_PER_MINUTE } = await import("../limits");
const { loginRequestId } = await import("../data/sign-ins");

// LINE's in-app browser on iOS can hop to the LINE app for auto-login and come back in a browser that
// doesn't have the /start cookie. The attempt is kept server-side; without the cookie, the person
// confirms their LINE name before a session opens (login CSRF).
const ORIGIN = "https://trippuan.example";
const IOS_LINE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0";
const FRIEND: LineProfile = { lineUserId: "U0123456789abcdef0123456789abcdef", displayName: "มิ้นท์", pictureUrl: null };

let fake: ReturnType<typeof fakeTablesDb>;
let warnings: string[];
const started: LineProfile[] = [];
/** Whether each session opened was a fresh one (SUC-59), in order. */
const freshness: boolean[] = [];
const verified: Array<{ code: string; codeVerifier: string; nonce: string; redirectUri: string }> = [];
/** How LINE says the person signed in, in the verified ID token. */
let amr: string[] = ["lineautologin"];

const deps = () => ({
  db: fake.db,
  startSession: async (profile: LineProfile, options: { fresh: boolean }) => {
    started.push(profile);
    freshness.push(options.fresh);
  },
  verify: async (input: { code: string; redirectUri: string; codeVerifier: string; nonce: string }) => {
    verified.push(input);
    return { profile: FRIEND, amr };
  },
});

/** /start: the state LINE will send back, and the cookie this browser keeps. */
async function start(returnTo = "/join/abc") {
  const { authorizeUrl, cookieValue } = await beginWebLogin(ORIGIN, returnTo, fake.db);
  return { state: new URL(authorizeUrl).searchParams.get("state")!, cookie: cookieValue };
}
const back = (query: Record<string, string>, cookieValue: string | undefined, userAgent: string | null = IOS_LINE) =>
  completeWebLogin({ origin: ORIGIN, searchParams: new URLSearchParams(query), cookieValue, userAgent }, deps());

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T12:00:00.000Z"));
  fake = fakeTablesDb();
  warnings = [];
  started.length = 0;
  freshness.length = 0;
  verified.length = 0;
  amr = ["lineautologin"];
  vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) => void warnings.push(args.join(" ")));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("web sign-in with the /start cookie (the usual browser)", () => {
  it("keeps the attempt server-side under a hash of the state, and signs in", async () => {
    const { state, cookie } = await start();
    expect(cookie).toBe(state);
    const [row] = fake.tables("login_requests");
    expect(row!.$id).toBe(loginRequestId(state));
    expect(JSON.stringify(row)).not.toContain(state);

    expect(await back({ state, code: "the-code" }, cookie)).toEqual({ outcome: "signed-in", returnTo: "/join/abc", freshNotProven: false });
    expect(started).toEqual([FRIEND]);
    expect(verified[0]).toMatchObject({ code: "the-code", nonce: row!.nonce, codeVerifier: row!.codeVerifier, redirectUri: `${ORIGIN}/auth/line/callback` });
    expect(fake.tables("login_requests")).toHaveLength(0);
  });

  it("uses each attempt once and for 10 minutes", async () => {
    const first = await start();
    await back({ state: first.state, code: "c" }, first.cookie);
    expect(await back({ state: first.state, code: "c" }, first.cookie)).toEqual({ outcome: "failed", returnTo: "/" });
    expect(warnings.at(-1)).toBe("Web sign-in refused: unknown-state (in LINE app browser: yes)");

    const late = await start();
    vi.setSystemTime(new Date("2026-12-05T12:10:00.000Z"));
    expect((await back({ state: late.state, code: "c" }, late.cookie)).outcome).toBe("failed");
    expect(started).toHaveLength(1);
  });
});

describe("a fresh sign-in (SUC-48)", () => {
  it("forces LINE's sign-in screen and comes back to the same screen, opening a new session", async () => {
    const { authorizeUrl, cookieValue } = await beginWebLogin(ORIGIN, "/trips/t1/promptpay?from=settings", fake.db, { forceLogin: true });
    const url = new URL(authorizeUrl);
    expect(url.searchParams.get("prompt")).toBe("login");
    expect(await back({ state: url.searchParams.get("state")!, code: "c" }, cookieValue)).toEqual({
      outcome: "signed-in",
      returnTo: "/trips/t1/promptpay?from=settings",
      // The default test amr is lineautologin: signed in, but not proven fresh.
      freshNotProven: true,
    });
    expect(started).toEqual([FRIEND]);
  });

  it("an ordinary sign-in does not force the screen (auto login inside LINE keeps working)", async () => {
    const { authorizeUrl } = await beginWebLogin(ORIGIN, "/", fake.db);
    expect(new URL(authorizeUrl).searchParams.has("prompt")).toBe(false);
  });
});

describe("starts per network address (SUC-60)", () => {
  const NOW = new Date("2026-12-05T12:00:00.000Z");

  it(`lets ${SIGN_IN_STARTS_PER_MINUTE} starts a minute through from one address, then refuses without saving a login request`, async () => {
    for (let i = 0; i < SIGN_IN_STARTS_PER_MINUTE; i++) {
      await beginWebLogin(ORIGIN, "/", fake.db, { clientIp: "203.0.113.7", now: NOW });
    }
    const saved = fake.tables("login_requests").length;
    await expect(beginWebLogin(ORIGIN, "/", fake.db, { clientIp: "203.0.113.7", now: NOW })).rejects.toBeInstanceOf(SignInStartLimitedError);
    expect(fake.tables("login_requests")).toHaveLength(saved);
    // Another address, and the same one next minute, go on.
    await beginWebLogin(ORIGIN, "/", fake.db, { clientIp: "198.51.100.2", now: NOW });
    await beginWebLogin(ORIGIN, "/", fake.db, { clientIp: "203.0.113.7", now: new Date(NOW.getTime() + 60_000) });
  });

  it("never stores the address itself", async () => {
    await beginWebLogin(ORIGIN, "/", fake.db, { clientIp: "203.0.113.7", now: NOW });
    expect(JSON.stringify(fake.tables("rate_limits"))).not.toContain("203.0.113.7");
  });
});

describe("which new sessions are fresh (SUC-59)", () => {
  const forcedStart = async () => {
    const { authorizeUrl, cookieValue } = await beginWebLogin(ORIGIN, "/trips/t1/promptpay", fake.db, { forceLogin: true });
    return { state: new URL(authorizeUrl).searchParams.get("state")!, cookie: cookieValue };
  };

  it.each([["pwd"], ["lineqr"], ["mfa"]])("a forced login proven by %s opens a fresh session", async (method) => {
    amr = [method];
    const { state, cookie } = await forcedStart();
    expect((await back({ state, code: "c" }, cookie)).outcome).toBe("signed-in");
    expect(freshness).toEqual([true]);
  });

  it.each([["lineautologin"], ["linesso"], []])("a forced login LINE reports as %s is not fresh", async (...methods) => {
    amr = methods;
    const { state, cookie } = await forcedStart();
    expect((await back({ state, code: "c" }, cookie)).outcome).toBe("signed-in");
    expect(freshness).toEqual([false]);
  });

  it("an ordinary recent sign-in is not fresh, even with a password", async () => {
    amr = ["pwd"];
    const { state, cookie } = await start();
    await back({ state, code: "c" }, cookie);
    expect(freshness).toEqual([false]);
  });

  it("can't be made fresh from the callback's query: only the login request row says it was forced", async () => {
    amr = ["pwd"];
    const { state, cookie } = await start();
    await back({ state, code: "c", fresh: "1", forceLogin: "true", prompt: "login" }, cookie);
    expect(freshness).toEqual([false]);
  });

  it("carries freshness through the confirm screen (the LINE-app hop), and only when it was proven", async () => {
    amr = ["pwd"];
    const forced = (await back({ state: (await forcedStart()).state, code: "c" }, undefined)) as { pendingId: string };
    amr = ["lineautologin"];
    const auto = (await back({ state: (await forcedStart()).state, code: "c" }, undefined)) as { pendingId: string };
    await confirmPendingSignIn(forced.pendingId, deps());
    await confirmPendingSignIn(auto.pendingId, deps());
    expect(freshness).toEqual([true, false]);
  });

  it("tells the callback when a forced login came back unproven, so the screen can offer the phone's browser", async () => {
    amr = ["lineautologin"];
    const weak = await back({ state: (await forcedStart()).state, code: "c" }, undefined);
    expect(weak).toMatchObject({ outcome: "confirm", freshNotProven: true });
    const { state, cookie } = await forcedStart();
    expect(await back({ state, code: "c" }, cookie)).toMatchObject({ outcome: "signed-in", freshNotProven: true });

    amr = ["pwd"];
    const proven = await forcedStart();
    expect(await back({ state: proven.state, code: "c" }, proven.cookie)).toMatchObject({ freshNotProven: false });
    const ordinary = await start();
    expect(await back({ state: ordinary.state, code: "c" }, ordinary.cookie)).toMatchObject({ freshNotProven: false });
  });

  it("logs which sign-in method LINE reported when a forced login isn't proven, from a fixed list only", async () => {
    amr = ["lineautologin", "something<script>"];
    const { state, cookie } = await forcedStart();
    await back({ state, code: "c" }, cookie);
    expect(warnings).toContain("Fresh sign-in not proven: LINE amr lineautologin,other");
  });
});

describe("web sign-in that comes back without the /start cookie (the LINE-app hop)", () => {
  it("verifies with LINE but opens no session until the person confirms their own name", async () => {
    const { state } = await start();
    const result = await back({ state, code: "the-code" }, undefined);
    expect(result.outcome).toBe("confirm");
    expect(started).toHaveLength(0);
    expect(warnings).toEqual(["Web sign-in fallback used: no-cookie (in LINE app browser: yes)"]);

    const pendingId = (result as { pendingId: string }).pendingId;
    // A bearer secret: 128 random bits, never a guessable row ID.
    expect(pendingId).toMatch(/^[0-9a-f]{32}$/);
    expect(await readPendingSignIn(pendingId, fake.db)).toEqual({ displayName: "มิ้นท์" });
    expect(await confirmPendingSignIn(pendingId, deps())).toBe("/join/abc");
    expect(started).toEqual([FRIEND]);
    // One tap only.
    expect(await confirmPendingSignIn(pendingId, deps())).toBeNull();
    expect(started).toHaveLength(1);
  });

  it("a retry's newer cookie also goes through the confirm screen, never straight to a session", async () => {
    const older = await start();
    const newer = await start();
    const result = await back({ state: older.state, code: "c" }, newer.cookie);
    expect(result.outcome).toBe("confirm");
    expect(started).toHaveLength(0);
    expect(warnings).toEqual(["Web sign-in fallback used: other-attempt (in LINE app browser: yes)"]);
    expect(await confirmPendingSignIn((result as { pendingId: string }).pendingId, deps())).toBe("/join/abc");
    expect(started).toEqual([FRIEND]);
  });

  it("'not me' drops it with no session; a pending sign-in lasts 5 minutes", async () => {
    const a = (await back({ state: (await start()).state, code: "c" }, undefined)) as { pendingId: string };
    await declinePendingSignIn(a.pendingId, fake.db);
    expect(await confirmPendingSignIn(a.pendingId, deps())).toBeNull();

    const b = (await back({ state: (await start()).state, code: "c" }, undefined)) as { pendingId: string };
    vi.setSystemTime(new Date("2026-12-05T12:05:00.000Z"));
    expect(await readPendingSignIn(b.pendingId, fake.db)).toBeNull();
    expect(await confirmPendingSignIn(b.pendingId, deps())).toBeNull();
    expect(started).toHaveLength(0);
  });

  it("never looks up a malformed pending ID", async () => {
    expect(await readPendingSignIn("../members/x", fake.db)).toBeNull();
    expect(await readPendingSignIn("6b118ea8001bf5261b4b", fake.db)).toBeNull();
    expect(await confirmPendingSignIn(undefined, deps())).toBeNull();
  });
});

describe("callbacks refused before LINE is asked (logged by reason, no values)", () => {
  it("names a missing state, LINE's error code and a missing code", async () => {
    expect(await back({ code: "c" }, undefined)).toEqual({ outcome: "failed", returnTo: "/" });
    expect(warnings.at(-1)).toBe("Web sign-in refused: no-state (in LINE app browser: yes)");

    const denied = await start();
    expect(await back({ state: denied.state, error: "access_denied", error_description: "PRIVATE" }, denied.cookie, null)).toEqual({
      outcome: "cancelled",
      returnTo: "/join/abc",
    });
    expect(warnings.at(-1)).toBe("Web sign-in refused: line-error (LINE error access_denied) (in LINE app browser: no)");

    const odd = await start();
    await back({ state: odd.state, error: "<script>" }, odd.cookie);
    expect(warnings.at(-1)).toContain("(LINE error other)");

    const noCode = await start();
    await back({ state: noCode.state }, noCode.cookie);
    expect(warnings.at(-1)).toContain("refused: no-code");
    expect(verified).toHaveLength(0);
  });

  it("never logs the state, the code, the cookie or LINE's error description", async () => {
    const { state, cookie } = await start();
    await back({ state, code: "SECRET-CODE" }, "y".repeat(43));
    await back({ state: "z".repeat(43), code: "SECRET-CODE", error_description: "PRIVATE" }, cookie);
    for (const value of [state, "y".repeat(43), "z".repeat(43), "SECRET-CODE", "PRIVATE"]) {
      expect(warnings.join("\n")).not.toContain(value);
    }
  });
});
