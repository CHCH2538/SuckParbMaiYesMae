import type { Satang } from "@/domain/money";

/** A Member as the Pool log names them: their name now (a Left member keeps theirs). */
export type PoolLogMemberRef = {
  memberId: string;
  displayName: string;
  /** The signed-in person: "(ฉัน)" after the name. */
  isViewer?: boolean;
};

export type PoolLogCollectionRef = {
  collectionId: string;
  collectionNumber: number;
  /** "เก็บเงินรอบที่ 1" or a custom name. */
  name: string;
};

type PoolLogEntryBase = {
  /** Unique in the Trip; the React key. */
  entryId: string;
  /** ISO timestamp the money moved (a payment: confirmedAt). Edits keep it. Groups the list by Bangkok day. */
  at: string;
  /** Always more than 0; the direction comes from `kind`. */
  satang: Satang;
  /** Where the row opens (a payment: its Collection detail). Leave out for a plain row. */
  href?: string;
  /** The record has an edit in change history: "แก้ไขแล้ว". Always false for payments in Stage 1. */
  isEdited?: boolean;
};

/** Stage 1: one confirmed Collection payment, by Slip or recorded by hand. Money in. */
export type CollectionPaymentEntry = PoolLogEntryBase & {
  kind: "collectionPayment";
  /** Who paid. */
  member: PoolLogMemberRef;
  collection: PoolLogCollectionRef;
  via: "slip" | "manual";
  /** Manual only. */
  method?: "transfer" | "cash";
  /** Slip: the Money holder who confirmed it. Manual: who recorded it. */
  confirmedByName: string;
};

/*
 * Stage 2 (Pool expense and Advance, SUC-25 categories) joins the union; nothing else changes:
 *
 * export type PoolExpenseEntry = PoolLogEntryBase & {
 *   kind: "poolExpense";
 *   title: string;                 // "ราเมนอิจิรัน"
 *   categoryId: string;
 *   paidBy: PoolLogMemberRef;
 *   isAdvance: boolean;            // "สำรองจ่าย"
 *   shareCount: number;            // "หาร 6 คน"
 * };
 */

/** Every movement into or out of the Pool wallet. Renderers switch on `kind` exhaustively. */
export type PoolLogEntry = CollectionPaymentEntry; // Stage 2: | PoolExpenseEntry

export type PoolLogDirection = "in" | "out";

/** Direction per kind, so totals and rows never read a flag. */
export const ENTRY_DIRECTION = {
  collectionPayment: "in",
} as const satisfies Record<PoolLogEntry["kind"], PoolLogDirection>;

/** The whole Trip, never filtered. The data layer keeps poolSatang = inSatang − outSatang, floored at 0. */
export type PoolLogTotals = {
  inSatang: Satang;
  outSatang: Satang;
  /** The Pool wallet amount. Never negative. */
  poolSatang: Satang;
  /** Spending beyond what was collected (Stage 2). 0 in Stage 1. Above 0, the third cell reads "ขาด ฿X". */
  shortfallSatang: Satang;
};

/** URL search params, applied by the server. Absent means no filter. Read with `readPoolLogFilters`. */
export type PoolLogFilters = {
  /** Search text, trimmed, 1–50 characters. */
  q?: string;
  /** A memberId: payments by this Member (Stage 1: the Member who paid). */
  member?: string;
  /** A collectionId. */
  collection?: string;
  /** "YYYY-MM-DD", one Bangkok day. */
  date?: string;
  /** Entries shown: 30, plus 30 per "ดูเพิ่ม", up to 300. Absent means 30. */
  limit?: number;
  // Stage 2: dir?: PoolLogDirection; category?: string;
};

export type PoolLogFilterOptions = {
  /** Every Member in Trip order, name-only and Left members included. */
  members: PoolLogMemberRef[];
  /** Every Collection, newest first. */
  collections: PoolLogCollectionRef[];
  /** Bangkok days that have at least one entry, newest first. */
  days: string[];
};

/** Only when a filter or search is on: every match, not just this page. */
export type PoolLogMatch = { count: number; inSatang: Satang; outSatang: Satang };

// ---------- Change history ----------

export type ChangeAction = "create" | "edit" | "delete";

/** What was changed. Stage 2 adds `| { kind: "poolExpense"; recordId: string; title: string }`. */
export type ChangeSubject =
  | {
      kind: "collectionPayment";
      recordId: string;
      /** Whose payment. */
      member: PoolLogMemberRef;
      collection: PoolLogCollectionRef;
      /** A Slip-confirmed create reads "ยืนยันสลิปของนุ่น". */
      via: "slip" | "manual";
    }
  | { kind: "collection"; recordId: string; collection: PoolLogCollectionRef };

/**
 * One changed field. create: `after` only. delete: `before` only. edit: changed fields only, both
 * sides (a side left out reads "ว่าง"). Money fields come with every change; others when present.
 */
export type ChangeField =
  /** A payment's amount, or a Collection's per-Member default. */
  | { field: "amount"; before?: Satang; after?: Satang }
  /** A Collection: one Member's owed amount. */
  | { field: "memberAmount"; member: PoolLogMemberRef; before?: Satang; after?: Satang }
  /** "YYYY-MM-DD". */
  | { field: "receivedDate" | "dueDate"; before?: string; after?: string }
  | { field: "method"; before?: "transfer" | "cash"; after?: "transfer" | "cash" }
  | { field: "name" | "note"; before?: string; after?: string };

export type ChangeEntry = {
  changeId: string;
  /** ISO timestamp. */
  at: string;
  /** Who did it: always a Member, by their name now. */
  actor: PoolLogMemberRef;
  action: ChangeAction;
  subject: ChangeSubject;
  fields: ChangeField[];
  /** The actor's reason, in their words. */
  reason?: string;
};
