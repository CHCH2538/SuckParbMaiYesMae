import { describe, expect, it } from "vitest";
import { memberBalances } from "./balance";
import { poolWalletFigures } from "./pool-wallet";
import { splitEqually } from "./split";

describe("memberBalances", () => {
  it("is what a Member paid in minus their shares: + is owed money, − owes", () => {
    const balances = memberBalances(["a", "b"], {
      payments: [
        { memberId: "a", satang: 1_000_000 },
        { memberId: "a", satang: 500_000 },
        { memberId: "b", satang: 200_000 },
      ],
      shares: [
        { memberId: "a", satang: 300_000 },
        { memberId: "b", satang: 300_000 },
        { memberId: "b", satang: 150 },
      ],
    });
    expect(balances.get("a")).toEqual({ paidInSatang: 1_500_000, sharesSatang: 300_000, balanceSatang: 1_200_000, hasShares: true, hasRecords: true });
    expect(balances.get("b")).toEqual({ paidInSatang: 200_000, sharesSatang: 300_150, balanceSatang: -100_150, hasShares: true, hasRecords: true });
  });

  it("gives a Member with nothing recorded a zero Balance and says so", () => {
    const balances = memberBalances(["a", "b"], { payments: [{ memberId: "a", satang: 100 }], shares: [] });
    expect(balances.get("a")).toEqual({ paidInSatang: 100, sharesSatang: 0, balanceSatang: 100, hasShares: false, hasRecords: true });
    expect(balances.get("b")).toEqual({ paidInSatang: 0, sharesSatang: 0, balanceSatang: 0, hasShares: false, hasRecords: false });
  });

  it("counts a 0-satang share as a share (1 satang split across 3)", () => {
    const shares = splitEqually(1, ["a", "b", "c"]);
    const balances = memberBalances(["a", "b", "c"], { payments: [], shares });
    expect(balances.get("c")).toEqual({ paidInSatang: 0, sharesSatang: 0, balanceSatang: 0, hasShares: true, hasRecords: true });
    expect(balances.get("a")!.balanceSatang).toBe(-1);
  });

  it("keeps a Member whose records remain but who is no longer listed, so nothing drops out of the sum", () => {
    const balances = memberBalances(["a"], { payments: [{ memberId: "gone", satang: 700 }], shares: [{ memberId: "gone", satang: 200 }] });
    expect([...balances.keys()]).toEqual(["a", "gone"]);
    expect(balances.get("gone")!.balanceSatang).toBe(500);
  });

  it("refuses amounts that are not whole satang", () => {
    expect(() => memberBalances(["a"], { payments: [{ memberId: "a", satang: 1.5 }], shares: [] })).toThrow(TypeError);
    expect(() => memberBalances(["a"], { payments: [], shares: [{ memberId: "a", satang: Number.NaN }] })).toThrow(TypeError);
  });
});

/** A small seeded PRNG (mulberry32), so every run checks the same trips and a failure can be replayed. */
function random(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return { next, int };
}

/** Amounts people type, plus the awkward ones: 1 satang, odd satang, large sums. */
function amount(rng: ReturnType<typeof random>): number {
  const kind = rng.int(0, 4);
  if (kind === 0) return 1;
  if (kind === 1) return rng.int(1, 999);
  if (kind === 2) return rng.int(1, 100_000) * 100;
  if (kind === 3) return rng.int(1, 10_000_000_000);
  return rng.int(1, 5_000_000);
}

describe("Balances sum to zero against the Pool wallet (SUC-24)", () => {
  // The Pool wallet's position is what it holds (wallet − Shortfall = in − out). That money belongs to
  // the Members, so the Balances add up to exactly it: Balances plus the Pool's own position (−it) are 0.
  it("holds for many random Trips, including Shortfalls and 1-satang leftovers", () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const rng = random(seed);
      const members = Array.from({ length: rng.int(1, 15) }, (_, i) => `m${i}`);
      const payments = Array.from({ length: rng.int(0, 30) }, () => ({ memberId: members[rng.int(0, members.length - 1)]!, satang: amount(rng) }));
      const expenses = Array.from({ length: rng.int(0, 25) }, () => {
        // A subset in Trip order, at least one Member.
        const chosen = members.filter(() => rng.next() < 0.7);
        return { satang: amount(rng), chargedTo: chosen.length > 0 ? chosen : [members[0]!] };
      });
      const shares = expenses.flatMap((e) => splitEqually(e.satang, e.chargedTo));

      const inSatang = payments.reduce((sum, p) => sum + p.satang, 0);
      const outSatang = expenses.reduce((sum, e) => sum + e.satang, 0);
      const { walletSatang, shortfallSatang } = poolWalletFigures({ inSatang, outSatang });
      const total = [...memberBalances(members, { payments, shares }).values()].reduce((sum, b) => sum + b.balanceSatang, 0);

      expect(total - (walletSatang - shortfallSatang), `seed ${seed}`).toBe(0);
    }
  });
});
