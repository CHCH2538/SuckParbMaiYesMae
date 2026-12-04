import { describe, expect, it } from "vitest";
import { shareRange, splitEqually } from "./split";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `m${i + 1}`);
const sum = (shares: { satang: number }[]) => shares.reduce((total, share) => total + share.satang, 0);

describe("splitEqually", () => {
  it("gives everyone the same share when the total divides evenly", () => {
    expect(splitEqually(594_000, ids(6))).toEqual(ids(6).map((memberId) => ({ memberId, satang: 99_000 })));
  });

  it("gives the leftover satang to the first Members, in the order given", () => {
    // ฿100 across 3: 3333 + 3333 + 3333 = 9999, so the first one gets the extra satang.
    expect(splitEqually(10_000, ["m1", "m2", "m3"])).toEqual([
      { memberId: "m1", satang: 3334 },
      { memberId: "m2", satang: 3333 },
      { memberId: "m3", satang: 3333 },
    ]);
    // 5 satang left over across 7: the first five get one more.
    const shares = splitEqually(7 * 1000 + 5, ids(7));
    expect(shares.map((s) => s.satang)).toEqual([1001, 1001, 1001, 1001, 1001, 1000, 1000]);
  });

  it("follows the caller's order, not the ids", () => {
    expect(splitEqually(101, ["zz", "aa"])).toEqual([
      { memberId: "zz", satang: 51 },
      { memberId: "aa", satang: 50 },
    ]);
  });

  it("handles one Member, a zero total and a total smaller than the number of Members", () => {
    expect(splitEqually(12_345, ["m1"])).toEqual([{ memberId: "m1", satang: 12_345 }]);
    expect(splitEqually(0, ids(3)).map((s) => s.satang)).toEqual([0, 0, 0]);
    expect(splitEqually(2, ids(4)).map((s) => s.satang)).toEqual([1, 1, 0, 0]);
  });

  it("always adds up to the total", () => {
    const totals = [0, 1, 99, 100, 101, 594_000, 1_000_001, 9_999_999, Number.MAX_SAFE_INTEGER];
    for (const total of totals) {
      for (let n = 1; n <= 13; n += 1) {
        const shares = splitEqually(total, ids(n));
        expect(shares).toHaveLength(n);
        expect(sum(shares)).toBe(total);
        const { min, max } = shareRange(shares);
        expect(max - min).toBeLessThanOrEqual(1);
      }
    }
  });

  it("throws when there is nobody to split with", () => {
    expect(() => splitEqually(10_000, [])).toThrow(RangeError);
  });

  it("refuses negative totals, repeated Members and amounts that are not whole satang", () => {
    expect(() => splitEqually(-100, ids(2))).toThrow(RangeError);
    expect(() => splitEqually(100, ["m1", "m1"])).toThrow(RangeError);
    expect(() => splitEqually(10.5, ids(2))).toThrow(TypeError);
  });
});

describe("shareRange", () => {
  it("returns the smallest and largest share", () => {
    expect(shareRange(splitEqually(594_000, ids(6)))).toEqual({ min: 99_000, max: 99_000 });
    expect(shareRange(splitEqually(594_001, ids(4)))).toEqual({ min: 148_500, max: 148_501 });
  });

  it("throws on an empty list", () => {
    expect(() => shareRange([])).toThrow(RangeError);
  });
});
