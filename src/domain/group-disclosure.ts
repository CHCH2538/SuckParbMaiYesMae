/**
 * What a LINE group may be told about money: the one place for these thresholds (security audit
 * 5 Dec 2026, H1 and M6). The rule: a group chat, non-Members included, never shows what any one
 * Member owes or paid. 1:1 chats and the app screens are not covered here: only Members see those.
 */

/**
 * H1: a Collection's amount per person, or any total of it, shows in a group only when at least this
 * many Members owe on it. With one, the amount is that Member's own (a top-up for one person, everyone
 * else at ฿0). Below it a group card shows no amount and names nobody: a name with "unpaid" would
 * tell that Member's amount too, to anyone who knows the Collection's total.
 */
export const OWING_MEMBERS_MIN_FOR_GROUP_AMOUNT = 2;

/** H1: true when a group may see a per-person amount or a total for a Collection that `owingCount` Members owe on (exempt Members left out). */
export function groupMayShowPerPersonAmount(owingCount: number): boolean {
  return owingCount >= OWING_MEMBERS_MIN_FOR_GROUP_AMOUNT;
}

/**
 * M6: Pool amounts built from payments (the Pool wallet, collected, a celebration total) show in a
 * group only when at least this many different Members have a confirmed Payment. With 2 payers, each
 * one can take their own payment off the total and learn the other's.
 */
export const PAYERS_MIN_FOR_GROUP_AMOUNT = 3;

/** M6: true when a group may see Pool amounts made of `payerCount` different Members' confirmed Payments. */
export function groupMayShowAmounts(payerCount: number): boolean {
  return payerCount >= PAYERS_MIN_FOR_GROUP_AMOUNT;
}
