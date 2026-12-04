import "server-only";
import { createHash } from "node:crypto";
import { Query, type Models } from "node-appwrite";
import { z } from "zod";
import { getStrings } from "@/strings";
import type { Satang } from "@/domain/money";
import { maskPromptPayId, parseStoredPromptPayId, type MaskedPromptPayId, type PromptPayId } from "@/domain/promptpay-id";
import { promptPayPayload } from "@/domain/promptpay-qr";
import { settlementTransfers, type SettlementTransfer } from "@/domain/settlement";
import { bangkokToday, tripPhaseInfo } from "@/domain/trip-phase";
import { balancesOf, listBalanceRows, poolWalletOf } from "./balance";
import { addChange } from "./change-history";
import { actorMemberRow, creatorOrMoneyHolderOfOpenTrip, listMemberRows, poolWalletRoles, writerMemberRow } from "./collections";
import { defineMutation, ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { inTransaction, listExpenseRows } from "./pool-expenses";
import { DATABASE_ID, MAX_SATANG, TABLES } from "./schema";
import { acceptsChanges, getTripRecord, rowId } from "./trips";

/**
 * The Settlement (SUC-27). The transfers are never stored as a plan: they are worked out every time
 * from the same records and rules as the Balances (SUC-24: approved Advances only, Left members
 * included) and the Pool wallet, which the Money holder pays out or is paid back for
 * (domain/settlement.ts). Only what a receiver marked received is stored, and it stands: the rest is
 * worked out around it.
 *
 * The reads are not one snapshot. A write landing between them makes the Balances disagree with the
 * Pool wallet (settlementTransfers throws a RangeError); the reads run again once, then the caller is
 * asked to try again. Only the Trip ID is logged, never the error's message or an amount.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type Db = Ctx["db"];

const ROW_LIMIT = 5000;

type SettlementRow = Models.Row & { tripId: string; startedAt: string; startedByMemberId: string; settledAt: string | null };
type TransferRow = Models.Row & {
  tripId: string;
  fromMemberId: string;
  toMemberId: string;
  amountSatang: Satang;
  receivedAt: string;
  receivedByMemberId: string;
};

export type SettlementMemberRef = { memberId: string; displayName: string };

export type SettlementView = {
  started: boolean;
  startedAt: string | null;
  /** Started, and nothing is left to transfer. A record changed after that can open new transfers. */
  settled: boolean;
  /** When the last transfer was marked received (kept even if a later record change opened new ones). */
  settledAt: string | null;
  /** Bind into markTransferReceived: refused (`version` / `changed`) when the Settlement moved on since. */
  version: string;
  /** Still to transfer, in the order the greedy makes them: the largest first. */
  remaining: {
    from: SettlementMemberRef;
    to: SettlementMemberRef;
    satang: Satang;
    /**
     * The receiver's PromptPay, masked, and the QR payload for this amount. Only on the viewer's own
     * transfers as payer, once the Settlement started, while the Trip is Settling, and only if the
     * receiver has one on file.
     */
    receiverPromptPay?: { kind: PromptPayId["kind"]; masked: MaskedPromptPayId; payload: string };
  }[];
  /** Marked received, oldest first. */
  completed: { transferId: string; from: SettlementMemberRef; to: SettlementMemberRef; satang: Satang; receivedAt: string }[];
};

/** The reads disagreed twice in a row: the screen asks the person to try again. */
export type TryAgain = { tryAgain: true };

/** What the Settlement is now, from one pass of reads. */
type SettlementState = {
  members: Awaited<ReturnType<typeof listMemberRows>>;
  holderId: string;
  settlement: SettlementRow | null;
  completed: TransferRow[];
  remaining: SettlementTransfer[];
  version: string;
};

/**
 * What a viewer saw: the transfers still to make, and which were marked received. A transfer marked,
 * or any record that changes a transfer, changes it.
 */
function settlementVersionOf(remaining: readonly SettlementTransfer[], completed: readonly Pick<TransferRow, "$id">[]): string {
  const parts = [remaining.map((t) => [t.fromMemberId, t.toMemberId, t.satang]), completed.map((t) => t.$id).toSorted()];
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16);
}

export async function getSettlementRow(db: Db, tripId: string): Promise<SettlementRow | null> {
  try {
    return await db.getRow<SettlementRow>({ databaseId: DATABASE_ID, tableId: TABLES.settlements, rowId: tripId });
  } catch (error) {
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}

async function listTransferRows(db: Db, tripId: string): Promise<TransferRow[]> {
  const { rows } = await db.listRows<TransferRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.settlementTransfers,
    queries: [Query.equal("tripId", tripId), Query.limit(ROW_LIMIT)],
    total: false,
  });
  return rows.toSorted((a, b) => a.receivedAt.localeCompare(b.receivedAt) || a.$id.localeCompare(b.$id));
}

/** One pass of reads, worked out. Throws a RangeError when the reads disagreed. Null with no Money holder. */
async function readOnce(db: Db, tripId: string): Promise<SettlementState | null> {
  const [members, rows, expenses, { holderId }, settlement, completed] = await Promise.all([
    listMemberRows(db, tripId),
    listBalanceRows(db, tripId),
    listExpenseRows(db, tripId),
    poolWalletRoles(db, tripId),
    getSettlementRow(db, tripId),
    listTransferRows(db, tripId),
  ]);
  // createTrip makes the Trip creator the Money holder, so every Trip has one.
  if (!holderId) return null;
  const remaining = settlementTransfers({
    balances: balancesOf(
      members.map((m) => m.$id),
      rows,
    ),
    pool: poolWalletOf(rows, expenses),
    moneyHolderMemberId: holderId,
    completed: completed.map((t) => ({ fromMemberId: t.fromMemberId, toMemberId: t.toMemberId, satang: t.amountSatang })),
  });
  return { members, holderId, settlement, completed, remaining, version: settlementVersionOf(remaining, completed) };
}

/** readOnce, run again once if its reads disagreed; TryAgain if they disagree twice. */
export async function readSettlement(db: Db, tripId: string): Promise<SettlementState | TryAgain | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await readOnce(db, tripId);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      // The message carries the satang difference: never log it.
      console.error(`Settlement reads disagreed: trip=${tripId}`);
    }
  }
  return { tryAgain: true };
}

export const isTryAgain = (state: object | null): state is TryAgain => state !== null && "tryAgain" in state;

/** A Member's own PromptPay ID as stored (digits), or null when they have none on file. */
export type PromptPayIdOf = (db: Db, tripId: string, memberId: string) => Promise<string | null>;

/**
 * TODO(SUC-38, PR #152): read the payee's stored PromptPay ID once SUC-38's data layer
 * (account-promptpay.ts) is on main. Until then no Member has one on file, so no QR is given.
 */
export const payeePromptPayIdOf: PromptPayIdOf = async () => null;

/**
 * The Settlement as it stands, for a Member of the Trip (a Left member too); null for anyone else.
 * Before it starts, the transfers it would make now.
 */
export async function getSettlementFor(
  ctx: Ctx,
  tripId: string,
  { today = bangkokToday(), promptPayIdOf = payeePromptPayIdOf }: { today?: string; promptPayIdOf?: PromptPayIdOf } = {},
): Promise<SettlementView | TryAgain | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const { db } = ctx;
  const [me, trip] = await Promise.all([actorMemberRow(ctx, tripId), getTripRecord(db, tripId)]);
  if (!me || !trip) return null;
  const state = await readSettlement(db, tripId);
  if (state === null || isTryAgain(state)) return state;

  const { members, settlement, completed, remaining, version } = state;
  const ref = (memberId: string): SettlementMemberRef => ({
    memberId,
    displayName: members.find((m) => m.$id === memberId)?.name ?? getStrings().poolLog.history.formerMember,
  });
  const mayPay = settlement !== null && tripPhaseInfo(trip, today).phase === "settling";
  /** The receiver's PromptPay for a transfer the viewer pays. */
  const promptPayFor = async (t: SettlementTransfer) => {
    if (!mayPay || t.fromMemberId !== me.$id) return null;
    const stored = await promptPayIdOf(db, tripId, t.toMemberId);
    const id = stored ? parseStoredPromptPayId(stored) : null;
    return id ? { kind: id.kind, masked: maskPromptPayId(id), payload: promptPayPayload(id, t.satang) } : null;
  };
  return {
    started: settlement !== null,
    startedAt: settlement?.startedAt ?? null,
    settled: settlement !== null && remaining.length === 0,
    settledAt: settlement?.settledAt ?? null,
    version,
    remaining: await Promise.all(
      remaining.map(async (t) => {
        const receiverPromptPay = await promptPayFor(t);
        return { from: ref(t.fromMemberId), to: ref(t.toMemberId), satang: t.satang, ...(receiverPromptPay && { receiverPromptPay }) };
      }),
    ),
    completed: completed.map((t) => ({ transferId: t.$id, from: ref(t.fromMemberId), to: ref(t.toMemberId), satang: t.amountSatang, receivedAt: t.receivedAt })),
  };
}

// ---------------------------------------------------------------- mutations

const tryAgain = (mutation: string) => new InvalidInputError(mutation, [{ path: "settlement", code: "try_again" }]);
const changed = (mutation: string) => new InvalidInputError(mutation, [{ path: "version", code: "changed" }]);
const isConflict = (error: unknown) => (error as { code?: number }).code === 409;

/**
 * The actor's Member row when they may start the Settlement: the Trip creator or the Money holder, not
 * a Left member, of a Trip that accepts changes and is in its Settling phase. Null otherwise.
 */
async function starterOf(ctx: Ctx, tripId: string) {
  const [managerId, trip, me] = await Promise.all([creatorOrMoneyHolderOfOpenTrip(ctx, tripId), getTripRecord(ctx.db, tripId), writerMemberRow(ctx, tripId)]);
  if (managerId === null || !trip || !me || tripPhaseInfo(trip, bangkokToday()).phase !== "settling") return null;
  return me;
}

/**
 * The Trip creator or Money holder starts the Settlement in the Settling phase. Starting again does
 * nothing: the row ID is the Trip's, so two starts at once collide and the second is "already started".
 * With nothing to transfer, it is settled at once.
 */
export const startSettlement = defineMutation({
  name: "startSettlement",
  input: z.object({ tripId: rowId }),
  authorize: async (ctx, input) => (await starterOf(ctx, input.tripId)) !== null,
  run: async (ctx, input): Promise<{ alreadyStarted: boolean }> => {
    const { db } = ctx;
    // Re-read just before writing: the actor may have stopped running the Trip's money since authorize.
    const me = await starterOf(ctx, input.tripId);
    if (!me) throw new ForbiddenError(startSettlement.name);
    if (await getSettlementRow(db, input.tripId)) return { alreadyStarted: true };
    const state = await readSettlement(db, input.tripId);
    if (isTryAgain(state)) throw tryAgain(startSettlement.name);
    if (!state) throw new ForbiddenError(startSettlement.name);

    const now = new Date().toISOString();
    const isSettled = state.remaining.length === 0;
    const by = { tripId: input.tripId, memberId: me.$id, memberName: me.name, targetId: input.tripId };
    try {
      await inTransaction(db, async (transactionId) => {
        await db.createRow({
          databaseId: DATABASE_ID,
          tableId: TABLES.settlements,
          rowId: input.tripId,
          data: { tripId: input.tripId, startedAt: now, startedByMemberId: me.$id, settledAt: isSettled ? now : null },
          transactionId,
        });
        await addChange(db, { ...by, action: "settlement_started" }, transactionId);
        if (isSettled) await addChange(db, { ...by, action: "settlement_settled" }, transactionId);
      });
    } catch (error) {
      if (isConflict(error)) return { alreadyStarted: true };
      throw error;
    }
    return { alreadyStarted: false };
  },
});
