import type { Satang } from "@/domain/money";

/**
 * Where one Member stands in a Collection. waiting: a Slip was sent and the Money holder has not
 * confirmed it yet (it beats partial). paid: confirmed money ≥ what they owe. exempt: owes 0 this
 * time, left out of every count.
 */
export type PaymentStatus = "unpaid" | "waiting" | "partial" | "paid" | "exempt";

export type CollectionSummary = {
  collectionId: string;
  collectionNumber: number;
  /** "เก็บเงินรอบที่ 1" or a custom name. */
  name: string;
  /** "YYYY-MM-DD". */
  dueDate: string;
  /** From the server; never computed in the browser. */
  isOverdue: boolean;
  /** Confirmed money in for this Collection. */
  collectedSatang: Satang;
  /** The sum of every Member's owedSatang. */
  totalSatang: Satang;
  paidCount: number;
  /** Every Member who owes more than 0 (name-only Members included, exempt ones not). */
  memberCount: number;
};

export type CollectionMemberRow = {
  memberId: string;
  displayName: string;
  status: PaymentStatus;
  /** This Member's amount for this Collection; it can differ per Member, including 0. */
  owedSatang: Satang;
  /** Confirmed so far. More than owedSatang when they overpaid (status paid). */
  paidSatang: Satang;
  /** 0 when paid; more than 0 for unpaid, waiting or partial. */
  remainingSatang: Satang;
  paidVia?: "slip" | "manual";
  /** Manual only. */
  method?: "transfer" | "cash";
  /** Manual only: who recorded it. */
  recordedByName?: string;
  /** ISO timestamp. */
  confirmedAt?: string;
  /** The signed-in person's own row: "(ฉัน)". */
  isViewer?: boolean;
  /** The Trip's Money holder: "· คนถือเงิน". */
  isMoneyHolder?: boolean;
};
