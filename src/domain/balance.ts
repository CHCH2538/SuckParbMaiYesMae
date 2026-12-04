import { assertSatang, type Satang } from "./money";

/**
 * A Member's Balance (GLOSSARY; SUC-24): what they paid in, minus their share of costs. Positive means
 * they are owed money, negative means they owe. Always calculated from the records, never stored.
 * Stage 2 has two kinds of record: confirmed payments into the Pool wallet and shares of Pool
 * expenses. Advances (SUC-22) and Side expenses (SUC-23) add theirs here.
 */

export type BalanceRecords = {
  /** Confirmed payments into the Pool wallet. */
  payments: ReadonlyArray<{ memberId: string; satang: Satang }>;
  /** Each Member's share of each Pool expense, as stored when it was saved. */
  shares: ReadonlyArray<{ memberId: string; satang: Satang }>;
};

export type MemberBalance = {
  paidInSatang: Satang;
  sharesSatang: Satang;
  balanceSatang: Satang;
  /** Any Pool expense is shared to them (a 0-satang share counts). */
  hasShares: boolean;
  /** Anything at all is recorded for them. */
  hasRecords: boolean;
};

/**
 * Every Member's Balance, keyed by memberId: the listed Members first, in the order given, then anyone
 * else the records name (a Member no longer listed keeps their records, so the Balances still add up).
 */
export function memberBalances(memberIds: readonly string[], records: BalanceRecords): Map<string, MemberBalance> {
  const balances = new Map<string, MemberBalance>();
  const of = (memberId: string) => {
    let balance = balances.get(memberId);
    if (!balance) {
      balance = { paidInSatang: 0, sharesSatang: 0, balanceSatang: 0, hasShares: false, hasRecords: false };
      balances.set(memberId, balance);
    }
    return balance;
  };
  for (const memberId of memberIds) of(memberId);
  for (const { memberId, satang } of records.payments) {
    assertSatang(satang);
    const balance = of(memberId);
    balance.paidInSatang += satang;
    balance.balanceSatang += satang;
    balance.hasRecords = true;
  }
  for (const { memberId, satang } of records.shares) {
    assertSatang(satang);
    const balance = of(memberId);
    balance.sharesSatang += satang;
    balance.balanceSatang -= satang;
    balance.hasShares = true;
    balance.hasRecords = true;
  }
  return balances;
}
