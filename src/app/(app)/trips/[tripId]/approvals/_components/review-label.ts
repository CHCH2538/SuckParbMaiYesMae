import { getStrings } from "@/strings";

/**
 * The words on the Trip home's "รออนุมัติ" button (S06a approval), by what is waiting: Slips only keep
 * "ตรวจสลิป", Advances only say "ตรวจสำรองจ่าย", both say "ตรวจทั้งหมด". Always a verb on S14.
 */
export function approvalsReviewLabel(slipCount: number, advanceCount: number): string {
  const t = getStrings().approvals;
  if (advanceCount === 0) return t.homeReview;
  return slipCount === 0 ? t.homeReviewAdvances : t.homeReviewAll;
}
