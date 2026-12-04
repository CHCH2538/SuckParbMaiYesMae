import { describe, expect, it } from "vitest";
import { backHrefOf } from "./back-href";

describe("backHrefOf", () => {
  it("goes back to Trip settings only when opened from there; anything else is Members", () => {
    expect(backHrefOf("t1", "settings")).toBe("/trips/t1/settings");
    expect(backHrefOf("t1", undefined)).toBe("/trips/t1/members");
    expect(backHrefOf("t1", "https://evil.example")).toBe("/trips/t1/members");
    expect(backHrefOf("t1", ["settings"])).toBe("/trips/t1/members");
  });
});
