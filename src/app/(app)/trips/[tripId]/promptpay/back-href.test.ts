import { describe, expect, it } from "vitest";
import { backHrefOf, changeHrefOf } from "./back-href";

describe("changeHrefOf (SUC-48: back here after a fresh sign-in)", () => {
  it("is this screen, keeping only a known `from`", () => {
    expect(changeHrefOf("t1", "settings")).toBe("/trips/t1/promptpay?from=settings");
    expect(changeHrefOf("t1", undefined)).toBe("/trips/t1/promptpay");
    expect(changeHrefOf("t1", "https://evil.example")).toBe("/trips/t1/promptpay");
    expect(changeHrefOf("a/../b", undefined)).toBe("/trips/a%2F..%2Fb/promptpay");
  });
});

describe("backHrefOf", () => {
  it("goes back to Trip settings only when opened from there; anything else is Members", () => {
    expect(backHrefOf("t1", "settings")).toBe("/trips/t1/settings");
    expect(backHrefOf("t1", undefined)).toBe("/trips/t1/members");
    expect(backHrefOf("t1", "https://evil.example")).toBe("/trips/t1/members");
    expect(backHrefOf("t1", ["settings"])).toBe("/trips/t1/members");
  });
});
