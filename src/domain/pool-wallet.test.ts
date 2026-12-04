import { describe, expect, it } from "vitest";
import { poolWalletFigures } from "./pool-wallet";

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
