import { describe, expect, it } from "vitest";
import { isInsideLine } from "./inside-line";

describe("isInsideLine", () => {
  it("is true for LINE's in-app browser", () => {
    expect(
      isInsideLine(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.10.0",
      ),
    ).toBe(true);
  });

  it("is false for other browsers and for no user agent", () => {
    expect(isInsideLine("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36")).toBe(false);
    expect(isInsideLine(null)).toBe(false);
  });
});
