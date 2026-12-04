import { describe, expect, it } from "vitest";
import { safeReturnTo } from "./return-to";

describe("safeReturnTo", () => {
  it.each([
    ["/", "/"],
    ["/trips/abc?tab=pool", "/trips/abc?tab=pool"],
    ["/join/XyZ123", "/join/XyZ123"],
  ])("keeps same-origin path %s", (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected);
  });

  it.each([
    "https://evil.example/",
    "//evil.example/x",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "trips/abc",
    "",
    null,
    undefined,
    42,
    ["/a"],
    "/" + "a".repeat(2048),
  ])("falls back to / for unsafe value %j", (input) => {
    expect(safeReturnTo(input)).toBe("/");
  });

  it("never returns the sign-in page itself (no loops)", () => {
    expect(safeReturnTo("/sign-in?returnTo=/x")).toBe("/");
  });
});
