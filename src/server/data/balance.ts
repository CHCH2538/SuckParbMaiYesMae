import "server-only";
import { getStrings } from "@/strings";
import { memberBalances, type MemberBalance } from "@/domain/balance";
import type { Satang } from "@/domain/money";
import { poolWalletFigures } from "@/domain/pool-wallet";
import { bangkokDay } from "@/domain/thai-date";
import { bangkokToday, tripPhaseInfo, type TripPhaseInfo } from "@/domain/trip-phase";
import { actorMemberRow, isLeftMember, listCollectionRows, listMemberRows, poolWalletRoles } from "./collections";
import type { MutationContext } from "./mutation";
import { expenseAt, listCategories, listExpenseRows, listShareRowsOfTrip, type ShareRow } from "./pool-expenses";
import { collectionRef, listPaymentRowsOfTrip, type PaymentRow, type PoolLogCollectionRef } from "./pool-log";
import { getTripRecord, rowId } from "./trips";

/**
 * Balances (SUC-24): what each Member paid in, minus their shares of Pool expenses, calculated on the
 * server from the records every time, in satang. Every Member of a Trip may see every Member's
 * Balance; nobody else sees any. The LINE group never shows one (the bot's group reply has no amount).
 * Shapes match app/(app)/trips/[tripId]/balance/[memberId]/_components/types.ts and BalanceSummary.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;

/** Confirmed payments and shares as the records memberBalances adds up. */
export function balancesFromRows(
  memberIds: readonly string[],
  payments: readonly Pick<PaymentRow, "memberId" | "amountSatang" | "status">[],
  shares: readonly Pick<ShareRow, "memberId" | "amountSatang">[],
): Map<string, MemberBalance> {
  return memberBalances(memberIds, {
    payments: payments.filter((p) => p.status === "confirmed").map((p) => ({ memberId: p.memberId, satang: p.amountSatang })),
    shares: shares.map((s) => ({ memberId: s.memberId, satang: s.amountSatang })),
  });
}

export type BalanceItemView =
  | {
      kind: "collectionPayment";
      itemId: string;
      at: string;
      satang: Satang;
      collection: PoolLogCollectionRef;
    }
  | {
      /** A confirmed payment with no Collection: a Slip sent in chat while none was open. */
      kind: "poolPayment";
      itemId: string;
      at: string;
      satang: Satang;
      /** YYYY-MM-DD, the Bangkok day the money arrived. */
      receivedDate: string;
      via: "slip" | "manual";
      /** Set only when the viewer may open the Slip's image: its sender, the Money holder or the Trip creator. */
      slipId: string | null;
    }
  | {
      kind: "poolExpenseShare";
      itemId: string;
      at: string;
      satang: Satang;
      expense: { expenseId: string; title: string; satang: Satang; shareCount: number; categoryName: string };
    };

/** S16 breakdown. hrefs are the page's job. */
export type BalanceView = {
  /** `isLeft` (SUC-26): a Left member, whose Balance still counts in the Settlement. Always set by getBalanceFor. */
  member: { memberId: string; displayName: string; isLeft?: boolean };
  isViewer: boolean;
  balanceSatang: Satang;
  totals: { paidInSatang: Satang; sharesSatang: Satang };
  /** Newest first. */
  items: BalanceItemView[];
  /** The Member's Slips still waiting; absent when none. */
  pendingSatang?: Satang;
  phase: TripPhaseInfo["phase"];
  /** SUC-46: the Trip is Archived, so its banner is the only one (no Left member banner, SUC-26). */
  archived: boolean;
  moneyHolderName: string;
};

const newestFirst = (a: { at: string; itemId: string }, b: { at: string; itemId: string }) =>
  b.at.localeCompare(a.at) || b.itemId.localeCompare(a.itemId);

/**
 * One Member's Balance and every record behind it, for a Member of the same Trip. Null when the viewer
 * isn't a Member, or memberId isn't a Member of this Trip.
 *
 * A confirmed payment with no Collection (a Slip sent in chat while none was open) is listed as
 * "poolPayment". Its Slip links only for whoever may see the Slip's image (getSlipImageFor's rule).
 */
export async function getBalanceFor(ctx: Ctx, tripId: string, memberId: string, today: string = bangkokToday()): Promise<BalanceView | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success || !rowId.safeParse(memberId).success) return null;
  const { db } = ctx;
  const me = await actorMemberRow(ctx, tripId);
  if (!me) return null;
  const [trip, members, collections, { holderId }, payments, expenses, shares, categories] = await Promise.all([
    getTripRecord(db, tripId),
    listMemberRows(db, tripId),
    listCollectionRows(db, tripId),
    poolWalletRoles(db, tripId),
    listPaymentRowsOfTrip(db, tripId),
    listExpenseRows(db, tripId),
    listShareRowsOfTrip(db, tripId),
    listCategories(db, tripId),
  ]);
  const member = members.find((m) => m.$id === memberId);
  if (!trip || !member) return null;

  const figures = balancesFromRows([member.$id], payments, shares).get(member.$id)!;
  const mine = payments.filter((p) => p.memberId === member.$id);
  const collectionOf = new Map(collections.map((c) => [c.$id, c]));
  const expenseOf = new Map(expenses.map((e) => [e.$id, e]));
  const categoryName = new Map(categories.map((c) => [c.categoryId, c.name]));

  const maySeeSlips = member.$id === me.$id || me.$id === holderId || me.userId === trip.creatorUserId;
  const paid = mine.flatMap((p): BalanceItemView[] => {
    if (p.status !== "confirmed") return [];
    const at = p.confirmedAt ?? p.$createdAt;
    if (!p.collectionId) {
      return [
        {
          kind: "poolPayment",
          itemId: p.$id,
          at,
          satang: p.amountSatang,
          receivedDate: p.receivedDate ?? bangkokDay(at),
          via: p.via,
          slipId: maySeeSlips && p.via === "slip" && p.slipId ? p.slipId : null,
        },
      ];
    }
    const collection = collectionOf.get(p.collectionId);
    // A Collection that is gone still counts in the figures (balancesFromRows) but has nothing to link to.
    if (!collection) return [];
    return [{ kind: "collectionPayment", itemId: p.$id, at, satang: p.amountSatang, collection: collectionRef(collection) }];
  });
  const owed = shares
    .filter((s) => s.memberId === member.$id)
    .flatMap((s): BalanceItemView[] => {
      const expense = expenseOf.get(s.expenseId);
      if (!expense) return [];
      return [
        {
          kind: "poolExpenseShare",
          itemId: s.$id,
          at: expenseAt(expense),
          satang: s.amountSatang,
          expense: {
            expenseId: expense.$id,
            title: expense.title,
            satang: expense.amountSatang,
            shareCount: shares.filter((x) => x.expenseId === expense.$id).length,
            categoryName: categoryName.get(expense.categoryId) ?? getStrings().expenses.categories.other,
          },
        },
      ];
    });
  const pendingSatang = mine.filter((p) => p.status === "waiting").reduce((sum, p) => sum + p.amountSatang, 0);

  return {
    member: { memberId: member.$id, displayName: member.name, isLeft: isLeftMember(member) },
    isViewer: member.$id === me.$id,
    balanceSatang: figures.balanceSatang,
    totals: { paidInSatang: figures.paidInSatang, sharesSatang: figures.sharesSatang },
    items: [...paid, ...owed].sort(newestFirst),
    ...(pendingSatang > 0 && { pendingSatang }),
    phase: tripPhaseInfo(trip, today).phase,
    archived: trip.archivedAt !== null,
    moneyHolderName: members.find((m) => m.$id === holderId)?.name ?? "",
  };
}

/** S16 summary: each Member's Balance (null while nothing is recorded for them), and the Pool wallet. */
export type BalancesView = {
  /** Only this Trip's current Members, keyed by memberId. */
  balances: Map<string, { balanceSatang: Satang | null; hasShares: boolean }>;
  poolSatang: Satang;
  shortfallSatang: Satang;
};

/** Every Member's Balance, for the Trip's Members only (null otherwise). */
export async function listBalancesFor(ctx: Ctx, tripId: string): Promise<BalancesView | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const { db } = ctx;
  if (!(await actorMemberRow(ctx, tripId))) return null;
  const [members, payments, expenses, shares] = await Promise.all([
    listMemberRows(db, tripId),
    listPaymentRowsOfTrip(db, tripId, "confirmed"),
    listExpenseRows(db, tripId),
    listShareRowsOfTrip(db, tripId),
  ]);
  const all = balancesFromRows(
    members.map((m) => m.$id),
    payments,
    shares,
  );
  const balances = new Map(
    members.map((m) => {
      const b = all.get(m.$id)!;
      return [m.$id, { balanceSatang: b.hasRecords ? b.balanceSatang : null, hasShares: b.hasShares }];
    }),
  );
  const { walletSatang, shortfallSatang } = poolWalletFigures({
    inSatang: payments.reduce((sum, p) => sum + p.amountSatang, 0),
    outSatang: expenses.reduce((sum, e) => sum + e.amountSatang, 0),
  });
  return { balances, poolSatang: walletSatang, shortfallSatang };
}

/**
 * SUC-26: the viewer's own Balance for the Left member banner on every Trip screen, as the Members list
 * shows it (null while nothing is recorded). Null unless the viewer is a Left member of the Trip.
 */
export async function getLeftViewerFor(
  ctx: Ctx,
  tripId: string,
): Promise<{ memberId: string; balanceSatang: Satang | null; hasShares: boolean } | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const me = await actorMemberRow(ctx, tripId);
  if (!me || !isLeftMember(me)) return null;
  const [payments, shares] = await Promise.all([listPaymentRowsOfTrip(ctx.db, tripId, "confirmed"), listShareRowsOfTrip(ctx.db, tripId)]);
  const mine = balancesFromRows([me.$id], payments, shares).get(me.$id)!;
  return { memberId: me.$id, balanceSatang: mine.hasRecords ? mine.balanceSatang : null, hasShares: mine.hasShares };
}
