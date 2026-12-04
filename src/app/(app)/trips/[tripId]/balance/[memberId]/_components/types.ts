import type { Satang } from "@/domain/money";
import type { HomePhase } from "../../../_components/types";

export type { HomePhase };

/**
 * Every record that moves a Member's Balance. Amounts are positive; BALANCE_EFFECT gives the sign.
 * Renderers switch on `kind` exhaustively, so a new kind fails to compile until it is drawn.
 * `at` is an ISO timestamp; for an expense, the server may pass its spentOn day at Bangkok noon.
 */
export type BalanceItem =
  | {
      kind: "collectionPayment";
      itemId: string;
      at: string;
      /** What this Member paid in, confirmed. */
      satang: Satang;
      collection: { collectionNumber: number; name: string };
      /** The Collection (S08). */
      href: string;
    }
  | {
      /** A confirmed payment with no Collection: a Slip sent in chat while none was open. */
      kind: "poolPayment";
      itemId: string;
      at: string;
      /** What this Member paid in, confirmed. */
      satang: Satang;
      /** YYYY-MM-DD, the Bangkok day the money arrived. */
      receivedDate: string;
      via: "slip" | "manual";
      /** The Slip's image, only for those who may see it (sender, Money holder, Trip creator). No link otherwise. */
      href?: string;
    }
  | {
      kind: "poolExpenseShare";
      itemId: string;
      at: string;
      /** This Member's share of the expense. */
      satang: Satang;
      /**
       * `categoryName` is a plain string so this has no type dependency on SUC-20's ExpenseCategory.
       * `shareCount`: how many Members the expense is split between.
       */
      expense: {
        title: string;
        satang: Satang;
        shareCount: number;
        categoryName: string;
      };
      /** The expense detail (S13). */
      href: string;
    };
// SUC-22: | { kind: "advance"; ... }            plus
// SUC-23: | { kind: "sideExpensePaid"; ... }    plus   | { kind: "sideExpenseShare"; ... }   minus
// early payback: | { kind: "payback"; ... }

export type BalanceEffect = "plus" | "minus";

/** Which way each kind moves a Balance. Adding a kind to BalanceItem without an entry here fails to compile. */
export const BALANCE_EFFECT = {
  collectionPayment: "plus",
  poolPayment: "plus",
  poolExpenseShare: "minus",
} as const satisfies Record<BalanceItem["kind"], BalanceEffect>;

export type BalanceBreakdownProps = {
  /** `isLeft` (SUC-26): a Left member. Their own screen gets the Left member banner, anyone else's the pill. */
  member: { memberId: string; displayName: string; isLeft?: boolean };
  /** The signed-in person's own screen: the title is "ยอดของฉัน" instead of "ยอดของ{name}". */
  isViewer: boolean;
  /** Calculated from the items on the server. Never stored. + is owed money, − owes. */
  balanceSatang: Satang;
  /** Sums for the equation line: "จ่ายเข้า ฿X − ส่วนที่ต้องหาร ฿Y = ฿Z". Future kinds add fields. */
  totals: { paidInSatang: Satang; sharesSatang: Satang };
  /** Newest first. The component groups them by Bangkok day. */
  items: BalanceItem[];
  /** Sent Slips not yet confirmed. They don't count yet: "รอยืนยัน ฿X ยังไม่นับ". */
  pendingSatang?: Satang;
  phase: HomePhase;
  /** SUC-46: the Trip is Archived. Its banner (from the Trip layout) is then the only one: no Left member banner. */
  archived?: boolean;
  moneyHolderName: string;
  hrefs: { back: string; poolLog: string };
};
