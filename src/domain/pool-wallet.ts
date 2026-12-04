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

/**
 * The Shortfall prompt's suggested amount for a top-up Collection: the Shortfall divided across every
 * Member, rounded up to whole baht, so together it always covers the Shortfall. 0 when there is nothing to cover.
 */
export function topUpPerMember(shortfallSatang: Satang, memberCount: number): Satang {
  assertSatang(shortfallSatang);
  if (shortfallSatang <= 0 || memberCount <= 0) return 0;
  // Whole numbers only: round each step up with remainders, never with a float division.
  const perMember = (shortfallSatang - (shortfallSatang % memberCount)) / memberCount + (shortfallSatang % memberCount ? 1 : 0);
  return perMember % 100 ? perMember - (perMember % 100) + 100 : perMember;
}
