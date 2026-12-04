import { assertSatang, type Satang } from "./money";

/**
 * The Pool wallet from what came in and what went out (GLOSSARY: Pool wallet, Shortfall). It is never
 * negative: spending beyond what was collected is a Shortfall, covered by the Money holder for now.
 */
export function poolWalletFigures({ inSatang, outSatang }: { inSatang: Satang; outSatang: Satang }): {
  walletSatang: Satang;
  shortfallSatang: Satang;
} {
  assertSatang(inSatang);
  assertSatang(outSatang);
  return { walletSatang: Math.max(0, inSatang - outSatang), shortfallSatang: Math.max(0, outSatang - inSatang) };
}
