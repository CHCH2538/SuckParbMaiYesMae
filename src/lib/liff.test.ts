// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const LIFF_ID = "1234567890-AbCdEfGh";
const messages = [{ type: "text" as const, text: "hi" }];

const sdk = {
  init: vi.fn(),
  isInClient: vi.fn(),
  isLoggedIn: vi.fn(),
  isApiAvailable: vi.fn(),
  shareTargetPicker: vi.fn(),
  login: vi.fn(),
  getAccessToken: vi.fn(),
  getIDToken: vi.fn(),
};
const loaded = vi.fn();

vi.mock("@line/liff", () => {
  loaded();
  return { default: sdk };
});

/** A fresh module each test: the wrapper keeps its one init per page load. */
const load = async () => {
  vi.resetModules();
  return import("./liff");
};

/** How LINE's LIFF transition opens a page: its tokens in the URL fragment. */
const OPENED_BY_LIFF = "/trips/t1/invite#access_token=at&context_token=ct&feature_token=ft";

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", OPENED_BY_LIFF);
  vi.stubEnv("NEXT_PUBLIC_LIFF_ID", LIFF_ID);
  sdk.init.mockResolvedValue(undefined);
  sdk.isInClient.mockReturnValue(true);
  sdk.isLoggedIn.mockReturnValue(true);
  sdk.isApiAvailable.mockReturnValue(true);
  sdk.shareTargetPicker.mockResolvedValue({ status: "success" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

/** No path signs in or reads a LINE token (ADR 0002: our server owns sign-in). */
const neverTouchesTokens = () => {
  expect(sdk.login).not.toHaveBeenCalled();
  expect(sdk.getAccessToken).not.toHaveBeenCalled();
  expect(sdk.getIDToken).not.toHaveBeenCalled();
};

describe("LIFF share", () => {
  it.each([
    ["unset", undefined],
    ["blank", ""],
    ["malformed", "../evil"],
    ["placeholder", "YOUR_LIFF_ID"],
  ])("with the LIFF ID %s: unavailable, and the SDK is never loaded", async (_case, id) => {
    vi.stubEnv("NEXT_PUBLIC_LIFF_ID", id);
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(false);
    expect(await liff.shareToLine(messages)).toBe("unavailable");
    expect(loaded).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
  });

  it("inits once with only the LIFF ID, however often it is asked", async () => {
    const liff = await load();
    await liff.canShareToLine();
    await liff.canShareToLine();
    await liff.shareToLine(messages);
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith({ liffId: LIFF_ID });
    neverTouchesTokens();
  });

  it("when init throws: unavailable, no throw", async () => {
    sdk.init.mockRejectedValue(new Error("INIT_FAILED"));
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(false);
    expect(await liff.shareToLine(messages)).toBe("unavailable");
    expect(sdk.shareTargetPicker).not.toHaveBeenCalled();
  });

  it("when shareTargetPicker is not available: unavailable, and the picker is never opened", async () => {
    sdk.isApiAvailable.mockImplementation((api: string) => api !== "shareTargetPicker");
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(false);
    expect(await liff.shareToLine(messages)).toBe("unavailable");
    expect(sdk.shareTargetPicker).not.toHaveBeenCalled();
    neverTouchesTokens();
  });

  it("outside LINE and not logged in: unavailable (it never logs in by itself)", async () => {
    sdk.isInClient.mockReturnValue(false);
    sdk.isLoggedIn.mockReturnValue(false);
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(false);
    neverTouchesTokens();
  });

  it("inside LINE but opened by the endpoint URL (not logged in to LIFF): unavailable", async () => {
    sdk.isInClient.mockReturnValue(true);
    sdk.isLoggedIn.mockReturnValue(false);
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(false);
    expect(await liff.shareToLine(messages)).toBe("unavailable");
    expect(sdk.shareTargetPicker).not.toHaveBeenCalled();
  });

  it("outside LINE but already logged in to LIFF: can share", async () => {
    sdk.isInClient.mockReturnValue(false);
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(true);
  });

  it("inside LINE: sends the messages through the picker", async () => {
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(true);
    expect(await liff.shareToLine(messages)).toBe("sent");
    expect(sdk.shareTargetPicker).toHaveBeenCalledWith(messages);
    neverTouchesTokens();
  });

  it("the picker closed without sending: cancelled", async () => {
    sdk.shareTargetPicker.mockResolvedValue(undefined);
    const liff = await load();
    expect(await liff.shareToLine(messages)).toBe("cancelled");
  });

  it("the picker failed: unavailable, no throw", async () => {
    sdk.shareTargetPicker.mockRejectedValue(new Error("EXCEPTION_IN_SUBWINDOW"));
    const liff = await load();
    expect(await liff.shareToLine(messages)).toBe("unavailable");
  });

  describe("never reloads the page (the LIFF browser's login loop)", () => {
    // What the real SDK does in the LIFF browser without LINE's tokens: liff.login(), a full-page hop
    // to LINE's "Logging in" and back, and init never resolves on this page.
    beforeEach(() => {
      sdk.init.mockImplementation(() => {
        const fragment = new URLSearchParams(window.location.hash.slice(1));
        if (sdk.isInClient() && !(fragment.has("access_token") && fragment.has("feature_token"))) {
          sdk.login();
          return new Promise(() => {});
        }
        return Promise.resolve();
      });
    });

    it("inside LINE on a page LINE didn't open with its tokens: no init, no login, the share link instead", async () => {
      for (const url of ["/trips/t1/invite", "/trips/t1/invite#access_token=at", "/trips/t1/invite?liff.hback=2"]) {
        window.history.replaceState(null, "", url);
        const liff = await load();
        expect(await liff.canShareToLine()).toBe(false);
        expect(await liff.shareToLine(messages)).toBe("unavailable");
      }
      expect(sdk.init).not.toHaveBeenCalled();
      expect(sdk.login).not.toHaveBeenCalled();
    });

    it("an init that left the page is never started again in this tab, so it can't loop", async () => {
      // Load 1: init starts and the page goes away before it finishes (here: a login hop anyway).
      sdk.init.mockImplementation(() => {
        sdk.login();
        return new Promise(() => {});
      });
      void (await load()).canShareToLine();
      await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));

      // Load 2, the same tab, even with LINE's tokens: LIFF stays off and the share link is used.
      const again = await load();
      expect(await again.canShareToLine()).toBe(false);
      expect(sdk.init).toHaveBeenCalledTimes(1);
      expect(sdk.login).toHaveBeenCalledTimes(1);
    });

    it("an init that finished leaves nothing behind: the next page load can share", async () => {
      expect(await (await load()).canShareToLine()).toBe(true);
      expect(await (await load()).canShareToLine()).toBe(true);
      expect(sdk.init).toHaveBeenCalledTimes(2);
      expect(sdk.login).not.toHaveBeenCalled();
    });

    it("outside LINE, init never logs in, so it runs without LINE's tokens", async () => {
      sdk.isInClient.mockReturnValue(false);
      window.history.replaceState(null, "", "/trips/t1/invite");
      expect(await (await load()).canShareToLine()).toBe(true);
      expect(sdk.init).toHaveBeenCalledTimes(1);
      expect(sdk.login).not.toHaveBeenCalled();
    });
  });

  it("a check that throws counts as unavailable", async () => {
    sdk.isApiAvailable.mockImplementation(() => {
      throw new Error("boom");
    });
    const liff = await load();
    expect(await liff.canShareToLine()).toBe(false);
  });
});
