import { describe, expect, it } from "vitest";
import { getStrings, locales } from ".";

function leaves(node: unknown, path = ""): Array<[string, unknown]> {
  if (typeof node !== "object" || node === null) return [[path, node]];
  return Object.entries(node).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key));
}

describe("strings", () => {
  it("returns Thai by default", () => {
    expect(getStrings().app.name).toBe("ทริปป่วน");
  });

  it.each(Object.entries(locales))("%s: every entry is non-empty text", (_locale, strings) => {
    for (const [path, value] of leaves(strings)) {
      expect(typeof value, path).toBe("string");
      expect((value as string).trim(), path).not.toBe("");
    }
  });

  it("Thai UI text uses no polite particles (design content rule)", () => {
    for (const [path, value] of leaves(locales.th)) {
      expect(value as string, path).not.toMatch(/ครับ|ค่ะ/);
    }
  });

  it("S14 and S10 say ยอด only for a Member's Balance; a plain amount is จำนวน or เงิน (PM)", () => {
    for (const [path, value] of leaves({ approvals: locales.th.approvals, slip: locales.th.slip })) {
      expect((value as string).replaceAll("ยอดของ", ""), path).not.toContain("ยอด");
    }
  });
});
