import { describe, expect, it } from "vitest";
import { parseLocale } from "./locale";

describe("parseLocale", () => {
  it.each(["th", "en"] as const)("keeps %s", (value) => {
    expect(parseLocale(value)).toBe(value);
  });

  it.each([undefined, null, "", "EN", " en", "en-GB", "fr", "__proto__", "toString", 1, ["en"]])(
    "is Thai for anything else: %j",
    (value) => {
      expect(parseLocale(value)).toBe("th");
    },
  );
});
