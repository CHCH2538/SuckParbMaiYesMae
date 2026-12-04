/**
 * Receipt rules (SUC-21). Every Pool expense, an Advance included, needs a Receipt, unless the Trip
 * creator or Money holder waives it. One with neither is incomplete. A Side expense never needs one.
 */

export type ReceiptFacts = {
  /** The Receipt photo's file in the private `receipts` bucket. Missing on rows from before SUC-21. */
  receiptFileId?: string | null;
  /** When the Receipt was waived. Missing on rows from before SUC-21. */
  receiptWaivedAt?: string | null;
};

/** A Pool expense is complete once it has a Receipt or a waiver. */
export function isPoolExpenseComplete({ receiptFileId, receiptWaivedAt }: ReceiptFacts): boolean {
  return Boolean(receiptFileId) || Boolean(receiptWaivedAt);
}
