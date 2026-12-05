import { beforeEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined) }),
}));

const { getLocale, getRequestStrings } = await import("./locale");
const { getStrings } = await import("@/strings");

beforeEach(() => jar.clear());

describe("getLocale", () => {
  it("is Thai with no cookie", async () => {
    expect(await getLocale()).toBe("th");
  });

  it("follows a valid tp_locale cookie", async () => {
    jar.set("tp_locale", "en");
    expect(await getLocale()).toBe("en");
  });

  it("is Thai for a cookie it doesn't know", async () => {
    jar.set("tp_locale", "en-US");
    expect(await getLocale()).toBe("th");
  });
});

describe("getRequestStrings", () => {
  it("outside a request render, the Thai catalogue", () => {
    expect(getRequestStrings()).toBe(getStrings("th"));
  });
});
