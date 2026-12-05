import { describe, expect, it } from "vitest";
import { format, getStrings, locales } from ".";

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

  it("format fills placeholders and leaves unknown ones", () => {
    expect(format("เหตุผลจาก{name}", { name: "แพร" })).toBe("เหตุผลจากแพร");
    expect(format("{a} {b}", { a: 1 })).toBe("1 {b}");
  });

  it("format picks the singular or plural word by the number (SUC-30)", () => {
    const t = "{count} {count|Member|Members}";
    expect(format(t, { count: 1 })).toBe("1 Member");
    expect(format(t, { count: 0 })).toBe("0 Members");
    expect(format(t, { count: 6 })).toBe("6 Members");
    expect(format(t, { count: "1,000" })).toBe("1,000 Members");
    expect(format("{n|item|items}", {})).toBe("{n|item|items}");
  });
});
