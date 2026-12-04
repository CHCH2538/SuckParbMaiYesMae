import type { ActionResult } from "@/lib/action-result";

/**
 * What every Advance action returns (SUC-22). Types only: safe to import from client components.
 *
 * `invalid` issues, by path:
 * - title: required, too_long · amount: required, invalid, too_small, below_repaid (an edit below what
 *   was already paid back), more_than_owed (a repayment) · spentOn, paidOn: required, invalid, future ·
 *   categoryId: invalid · note: too_long · member: too_small, too_big, invalid · reason: required, too_long
 * - receipt: receipt-required (approving one with neither a Receipt nor a waiver)
 * - expenseId: repaid (deleting one that was partly paid back)
 *
 * `forbidden`: not allowed now (who you are, its status, or someone decided or repaid it a moment ago).
 * `closed`: refused because the Trip is Closed.
 */
export type AdvanceActionResult<Data = undefined> = ActionResult<Data> | { ok: false; error: "closed" };
