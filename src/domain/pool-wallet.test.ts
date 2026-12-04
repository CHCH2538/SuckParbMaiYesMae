import { describe, expect, it } from "vitest";
import { poolWalletFigures, topUpPerMember } from "./pool-wallet";

describe("poolWalletFigures", () => {
  it("is what came in minus what went out, with no Shortfall", () => {
    expect(poolWalletFigures({ inSatang: 6_000_000, outSatang: 1_250_050 })).toEqual({ walletSatang: 4_749_950, shortfallSatang: 0 });
  });

  it("is zero when nothing moved", () => {
    expect(poolWalletFigures({ inSatang: 0, outSatang: 0 })).toEqual({ walletSatang: 0, shortfallSatang: 0 });
  });

  it("is zero, never negative, when exactly spent", () => {
    expect(poolWalletFigures({ inSatang: 500_000, outSatang: 500_000 })).toEqual({ walletSatang: 0, shortfallSatang: 0 });
  });

  it("stays at zero and reports a Shortfall when more went out than came in", () => {
    expect(poolWalletFigures({ inSatang: 6_000_000, outSatang: 6_324_001 })).toEqual({ walletSatang: 0, shortfallSatang: 324_001 });
  });

  it("refuses amounts that are not whole satang", () => {
    expect(() => poolWalletFigures({ inSatang: 0.5, outSatang: 0 })).toThrow(TypeError);
  });
});

describe("topUpPerMember", () => {
  it("divides the Shortfall across every Member, rounded up to whole baht", () => {
    // ฿3,240 across 6 is ฿540 each.
    expect(topUpPerMember(324_000, 6)).toBe(54_000);
    // ฿3,240.01 across 6 is ฿540.0016…, so ฿541.
    expect(topUpPerMember(324_001, 6)).toBe(54_100);
    // ฿10 across 3 is ฿3.33…, so ฿4: together it always covers the Shortfall.
    expect(topUpPerMember(1_000, 3)).toBe(400);
    expect(topUpPerMember(1, 1)).toBe(100);
  });

  it("is nothing without a Shortfall or Members", () => {
    expect(topUpPerMember(0, 6)).toBe(0);
    expect(topUpPerMember(500, 0)).toBe(0);
  });
});
