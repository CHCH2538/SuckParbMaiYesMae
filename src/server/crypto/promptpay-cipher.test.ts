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

  it("refuses to read an encrypted value once the key is gone", async () => {
    vi.stubEnv("PROMPTPAY_KEY", hex);
    const sealed = (await load()).sealPromptPayId("pool_wallets.promptPayId", "0812345678");
    vi.stubEnv("PROMPTPAY_KEY", "");
    const { openPromptPayId } = await load();
    expect(() => openPromptPayId("pool_wallets.promptPayId", sealed)).toThrow(/PROMPTPAY_KEY is not set/);
  });
});
