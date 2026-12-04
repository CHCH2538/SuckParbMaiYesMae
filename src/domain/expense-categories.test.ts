import { describe, expect, it } from "vitest";
import { categoryNameKey, isDefaultCategoryKey } from "./expense-categories";

describe("expense categories", () => {
  it("knows the six defaults by key", () => {
    expect(["food", "drinks", "stay", "transport", "activities", "other"].every(isDefaultCategoryKey)).toBe(true);
    expect(isDefaultCategoryKey("shopping")).toBe(false);
    expect(isDefaultCategoryKey("Food")).toBe(false);
  });

  it("matches names after NFC and trimming, ignoring case", () => {
    expect(categoryNameKey("  Shopping ")).toBe(categoryNameKey("shopping"));
    // "é" composed and decomposed are one name.
    expect(categoryNameKey("café")).toBe(categoryNameKey("café"));
    expect(categoryNameKey(" อาหาร ")).toBe("อาหาร");
    expect(categoryNameKey("ของฝาก")).not.toBe(categoryNameKey("ของกิน"));
  });
});
