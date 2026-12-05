import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Fresh module per test: the "warned once" flag starts clear.
const load = () => import("./promptpay-cipher");
// Made here, per run: no key value is ever written down.
const hex = randomBytes(32).toString("hex");

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllEnvs());

describe("sealPromptPayId / openPromptPayId (SUC-53)", () => {
  it("with PROMPTPAY_KEY set, writes an encrypted value and reads it back", async () => {
    vi.stubEnv("PROMPTPAY_KEY", hex);
    const { sealPromptPayId, openPromptPayId } = await load();
    const sealed = sealPromptPayId("pool_wallets.promptPayId", "0812345678");
    expect(sealed).toMatch(/^v1:/);
    expect(openPromptPayId("pool_wallets.promptPayId", sealed)).toBe("0812345678");
    // Older plain rows still read, until the conversion script encrypts them.
    expect(openPromptPayId("account_promptpay.promptPayId", "0898765432")).toBe("0898765432");
  });

  it("with no key, keeps working as before: writes plain and warns once, never with the number", async () => {
    vi.stubEnv("PROMPTPAY_KEY", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { sealPromptPayId, openPromptPayId } = await load();
    expect(sealPromptPayId("pool_wallets.promptPayId", "0812345678")).toBe("0812345678");
    expect(sealPromptPayId("account_promptpay.promptPayId", "0898765432")).toBe("0898765432");
    expect(openPromptPayId("pool_wallets.promptPayId", "0812345678")).toBe("0812345678");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0])).toMatch(/PROMPTPAY_KEY/);
    expect(String(warn.mock.calls[0])).not.toMatch(/0812345678/);
  });

  it("in Production with no key, refuses to write rather than saving the number plain", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("PROMPTPAY_KEY", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { sealPromptPayId } = await load();
    const error = (() => {
      try {
        sealPromptPayId("pool_wallets.promptPayId", "0812345678");
      } catch (e) {
        return e as Error;
      }
    })();
    expect(error?.message).toMatch(/PROMPTPAY_KEY/);
    expect(error?.message).not.toContain("0812345678");
    expect(warn).not.toHaveBeenCalled();
  });

  it("in Production with a key, seals as anywhere else", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("PROMPTPAY_KEY", hex);
    const { sealPromptPayId, openPromptPayId } = await load();
    const sealed = sealPromptPayId("account_promptpay.promptPayId", "0812345678");
    expect(sealed).toMatch(/^v1:/);
    expect(openPromptPayId("account_promptpay.promptPayId", sealed)).toBe("0812345678");
  });

  it("in Preview with no key, writes plain with one warning", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("PROMPTPAY_KEY", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { sealPromptPayId } = await load();
    expect(sealPromptPayId("pool_wallets.promptPayId", "0812345678")).toBe("0812345678");
    expect(sealPromptPayId("pool_wallets.promptPayId", "0898765432")).toBe("0898765432");
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("passes REMOVED_PROMPTPAY_ID (SUC-54) through unchanged: never sealed, never refused, read as is", async () => {
    for (const [env, key] of [["production", hex], ["production", ""], ["preview", ""], ["", hex]] as const) {
      vi.resetModules();
      vi.stubEnv("VERCEL_ENV", env);
      vi.stubEnv("PROMPTPAY_KEY", key);
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { sealPromptPayId, openPromptPayId, REMOVED_PROMPTPAY_ID } = await load();
      expect(REMOVED_PROMPTPAY_ID).toBe("removed");
      expect(sealPromptPayId("pool_wallets.promptPayId", REMOVED_PROMPTPAY_ID)).toBe(REMOVED_PROMPTPAY_ID);
      expect(openPromptPayId("pool_wallets.promptPayId", REMOVED_PROMPTPAY_ID)).toBe(REMOVED_PROMPTPAY_ID);
    }
  });

  it("with no key, still writes nothing but a whole plain ID", async () => {
    vi.stubEnv("PROMPTPAY_KEY", "");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { sealPromptPayId } = await load();
    expect(() => sealPromptPayId("pool_wallets.promptPayId", "v1:abc:def")).toThrow();
  });

  it("with a malformed key, refuses to write rather than writing plain", async () => {
    vi.stubEnv("PROMPTPAY_KEY", hex.slice(2));
    const { sealPromptPayId } = await load();
    expect(() => sealPromptPayId("pool_wallets.promptPayId", "0812345678")).toThrow(/PROMPTPAY_KEY/);
  });

  describe("PROMPTPAY_STRICT (SUC-60)", () => {
    /** The error a call throws, or undefined. */
    const thrown = (call: () => unknown) => {
      try {
        call();
      } catch (e) {
        return e as Error;
      }
    };

    it("off (unset, or anything but exactly \"on\"): an older plain value still reads as before", async () => {
      for (const off of ["", "ON", "true", "1", " on"]) {
        vi.resetModules();
        vi.stubEnv("PROMPTPAY_KEY", hex);
        vi.stubEnv("PROMPTPAY_STRICT", off);
        const { openPromptPayId } = await load();
        expect(openPromptPayId("pool_wallets.promptPayId", "0812345678")).toBe("0812345678");
      }
    });

    it("on: a plain stored value is refused with PromptPayCipherError naming the column, never the number", async () => {
      vi.stubEnv("PROMPTPAY_KEY", hex);
      vi.stubEnv("PROMPTPAY_STRICT", "on");
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { openPromptPayId } = await load();
      const { PromptPayCipherError } = await import("./promptpay-envelope");
      const error = thrown(() => openPromptPayId("account_promptpay.promptPayId", "0812345678"));
      expect(error).toBeInstanceOf(PromptPayCipherError);
      expect(error?.message).toMatch(/PROMPTPAY_STRICT/);
      expect(error?.message).not.toMatch(/0812345678|5678|\b10\b/);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0])).toContain("account_promptpay.promptPayId");
      expect(String(warn.mock.calls[0])).not.toMatch(/0812345678|5678|\b10\b/);
    });

    it("on: logs once per column, however many plain values are refused", async () => {
      vi.stubEnv("PROMPTPAY_KEY", hex);
      vi.stubEnv("PROMPTPAY_STRICT", "on");
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { openPromptPayId } = await load();
      for (const digits of ["0812345678", "0898765432", "0812345678"]) {
        expect(() => openPromptPayId("pool_wallets.promptPayId", digits)).toThrow();
      }
      expect(warn).toHaveBeenCalledTimes(1);
      expect(() => openPromptPayId("account_promptpay.promptPayId", "0812345678")).toThrow();
      expect(warn).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(warn.mock.calls)).not.toMatch(/0812345678|0898765432/);
    });

    it("on: an encrypted value reads as before, and REMOVED_PROMPTPAY_ID (not a number) passes through", async () => {
      vi.stubEnv("PROMPTPAY_KEY", hex);
      vi.stubEnv("PROMPTPAY_STRICT", "on");
      const { sealPromptPayId, openPromptPayId, REMOVED_PROMPTPAY_ID } = await load();
      const sealed = sealPromptPayId("pool_wallets.promptPayId", "0812345678");
      expect(openPromptPayId("pool_wallets.promptPayId", sealed)).toBe("0812345678");
      expect(openPromptPayId("pool_wallets.promptPayId", REMOVED_PROMPTPAY_ID)).toBe(REMOVED_PROMPTPAY_ID);
    });

    it("on with no PROMPTPAY_KEY: nothing reads, plain or encrypted", async () => {
      vi.stubEnv("PROMPTPAY_KEY", hex);
      const sealed = (await load()).sealPromptPayId("pool_wallets.promptPayId", "0812345678");
      vi.resetModules();
      vi.stubEnv("PROMPTPAY_KEY", "");
      vi.stubEnv("PROMPTPAY_STRICT", "on");
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { openPromptPayId } = await load();
      expect(() => openPromptPayId("pool_wallets.promptPayId", "0812345678")).toThrow(/PROMPTPAY_STRICT/);
      expect(() => openPromptPayId("pool_wallets.promptPayId", sealed)).toThrow(/PROMPTPAY_KEY is not set/);
    });
  });

  it("refuses to read an encrypted value once the key is gone", async () => {
    vi.stubEnv("PROMPTPAY_KEY", hex);
    const sealed = (await load()).sealPromptPayId("pool_wallets.promptPayId", "0812345678");
    vi.stubEnv("PROMPTPAY_KEY", "");
    const { openPromptPayId } = await load();
    expect(() => openPromptPayId("pool_wallets.promptPayId", sealed)).toThrow(/PROMPTPAY_KEY is not set/);
  });
});
