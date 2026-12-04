import "server-only";
import { getStrings } from "@/strings";
import type { Satang } from "@/domain/money";
import { settlementTransfers } from "@/domain/settlement";
import { balancesOf, listBalanceRows, poolWalletOf } from "./balance";
import { actorMemberRow, listMemberRows, poolWalletRoles } from "./collections";
import type { MutationContext } from "./mutation";
import { listExpenseRows } from "./pool-expenses";
import { rowId } from "./trips";

/**
 * The Settlement (SUC-27), calculation only: the transfers that would clear every Balance now, worked
 * out from the same records and rules as the Balances (SUC-24: approved Advances only, Left members
 * included) and the Pool wallet, which the Money holder pays out or is paid back for
 * (domain/settlement.ts). Nothing is stored yet, so no transfer is completed.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;

export type SettlementMemberRef = { memberId: string; displayName: string };

export type SettlementPreview = {
  /** In the order the greedy makes them: the largest first. */
  transfers: { from: SettlementMemberRef; to: SettlementMemberRef; satang: Satang }[];
};

/** The Settlement's transfers as they stand, for a Member of the Trip (a Left member too); null for anyone else. */
export async function getSettlementPreviewFor(ctx: Ctx, tripId: string): Promise<SettlementPreview | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const { db } = ctx;
  if (!(await actorMemberRow(ctx, tripId))) return null;
  const [members, rows, expenses, { holderId }] = await Promise.all([
    listMemberRows(db, tripId),
    listBalanceRows(db, tripId),
    listExpenseRows(db, tripId),
    poolWalletRoles(db, tripId),
  ]);
  // createTrip makes the Trip creator the Money holder, so every Trip has one.
  if (!holderId) return null;

  const transfers = settlementTransfers({
    balances: balancesOf(
      members.map((m) => m.$id),
      rows,
    ),
    pool: poolWalletOf(rows, expenses),
    moneyHolderMemberId: holderId,
    completed: [],
  });
  const ref = (memberId: string): SettlementMemberRef => ({
    memberId,
    displayName: members.find((m) => m.$id === memberId)?.name ?? getStrings().poolLog.history.formerMember,
  });
  return { transfers: transfers.map((t) => ({ from: ref(t.fromMemberId), to: ref(t.toMemberId), satang: t.satang })) };
}
