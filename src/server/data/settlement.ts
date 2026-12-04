import "server-only";
import { createHash } from "node:crypto";
import { Query, type Models } from "node-appwrite";
import { z } from "zod";
import { getStrings } from "@/strings";
import type { Satang } from "@/domain/money";
import { maskPromptPayId, parseStoredPromptPayId, type MaskedPromptPayId } from "@/domain/promptpay-id";
import { promptPayPayload } from "@/domain/promptpay-qr";
import { settlementTransfers, type SettlementTransfer } from "@/domain/settlement";
import { bangkokToday, tripPhaseInfo } from "@/domain/trip-phase";
import { balancesOf, listBalanceRows, poolWalletOf } from "./balance";
import { addChange } from "./change-history";
import { actorMemberRow, creatorOrMoneyHolderOfOpenTrip, listMemberRows, poolWalletRoles, writerMemberRow } from "./collections";
import { defineMutation, ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { inTransaction, listExpenseRows } from "./pool-expenses";
import { getPoolWalletRow } from "./pool-wallets";
import { DATABASE_ID, TABLES } from "./schema";
import { acceptsChanges, getTripRecord, rowId, type TripRecord } from "./trips";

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
 *
 * Shapes match app/(app)/trips/[tripId]/settlement/_components/types.ts; hrefs are the page's job.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type Db = Ctx["db"];
type MemberRow = Awaited<ReturnType<typeof listMemberRows>>[number];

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

/**
 * One side of a transfer: a Member, or the Pool wallet, which the Money holder pays out of or is paid
 * back into. The Money holder's side is the Pool wallet only when every satang they move is Pool
 * money: their own Balance lies between 0 and the Pool wallet's position. Otherwise their own money is
 * netted in, and they show as themselves.
 */
export type SettlementParty =
  | { kind: "member"; memberId: string; displayName: string; isMe: boolean }
  | { kind: "pool"; holderName: string; holderIsMe: boolean };

export type SettlementTransferView = {
  /** Still to make: the same for the same two Members. Received: its stored row's ID. */
  transferId: string;
  from: SettlementParty;
  to: SettlementParty;
  satang: Satang;
  status: "todo" | "received";
  receivedAt?: string;
  /** The receiver has a PromptPay on file: the Pool wallet's receiving account, or the Member's own (SUC-38). */
  receiverHasPromptPay: boolean;
  /**
   * The receiver's PromptPay, masked, and the QR payload with this exact amount. Only on a transfer the
   * viewer pays, still to make, once the Settlement started and while the Trip is Settling. The page
   * turns the payload into the QR image on the server; the payload itself never reaches the browser.
   */
  qr?: { masked: MaskedPromptPayId; payload: string };
};

export type SettlementView = {
  started: boolean;
  startedAt: string | null;
  /** Started, and nothing is left to transfer. A record changed after that can open new transfers. */
  settled: boolean;
  /** When the last transfer was marked received (kept even if a later record change opened new ones). */
  settledAt: string | null;
  /** Bind into markTransferReceived: refused (`version` / `changed`) when the Settlement moved on since. */
  version: string;
  /** Not started, and the viewer may start it now. */
  canStart: boolean;
  /** Who may start it: the Trip creator and the Money holder (one name when they are the same Member). */
  starterNames: string[];
  /** Received ones first, oldest first; then the ones still to make, largest first (the greedy's order). */
  transfers: SettlementTransferView[];
};

/** The reads disagreed twice in a row: the screen asks the person to try again. */
export type TryAgain = { tryAgain: true };

/** What the Settlement is now, from one pass of reads. */
type SettlementState = {
  members: MemberRow[];
  holderId: string;
  /** The Money holder's side is the Pool wallet (see SettlementParty). */
  holderIsPool: boolean;
  settlement: SettlementRow | null;
  completed: TransferRow[];
  remaining: SettlementTransfer[];
  version: string;
};

/** A short fixed ID from its parts: hex, so a valid row ID. */
const fixedId = (...parts: string[]) => createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24);

/** A transfer still to make, named by its Trip and two Members: the greedy never pairs them twice. */
export const transferIdOf = (tripId: string, t: Pick<SettlementTransfer, "fromMemberId" | "toMemberId">) => fixedId(tripId, t.fromMemberId, t.toMemberId);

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
  const balances = balancesOf(
    members.map((m) => m.$id),
    rows,
  );
  const pool = poolWalletOf(rows, expenses);
  const remaining = settlementTransfers({
    balances,
    pool,
    moneyHolderMemberId: holderId,
    completed: completed.map((t) => ({ fromMemberId: t.fromMemberId, toMemberId: t.toMemberId, satang: t.amountSatang })),
  });
  const poolPosition = pool.walletSatang - pool.shortfallSatang;
  const own = balances.get(holderId)?.balanceSatang ?? 0;
  const holderIsPool = poolPosition !== 0 && own >= Math.min(0, poolPosition) && own <= Math.max(0, poolPosition);
  return { members, holderId, holderIsPool, settlement, completed, remaining, version: settlementVersionOf(remaining, completed) };
}

/**
 * readOnce, run again once if its reads disagreed; TryAgain if they disagree twice. The one read of
 * "the Settlement now": SUC-38's payee check should use it too, so the stored transfers count there.
 */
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
 * TODO(SUC-38, PR #152): read the payee's stored PromptPay ID through SUC-38's data layer
 * (account-promptpay.ts) once it is on main. Until then no Member has one on file: only transfers into
 * the Pool wallet get a QR.
 */
export const payeePromptPayIdOf: PromptPayIdOf = async () => null;

/**
 * The actor's Member row when they may start the Settlement: the Trip creator or the Money holder, not
 * a Left member, of a Trip that accepts changes and is in its Settling phase. Null otherwise.
 */
async function starterOf(ctx: Ctx, tripId: string): Promise<MemberRow | null> {
  const [managerId, trip, me] = await Promise.all([creatorOrMoneyHolderOfOpenTrip(ctx, tripId), getTripRecord(ctx.db, tripId), writerMemberRow(ctx, tripId)]);
  if (managerId === null || !trip || !me || tripPhaseInfo(trip, bangkokToday()).phase !== "settling") return null;
  return me;
}

/** The Trip creator and the Money holder, by name, once each. */
function starterNamesOf(trip: TripRecord, members: readonly MemberRow[], holderId: string): string[] {
  const creator = members.find((m) => m.userId === trip.creatorUserId);
  const holder = members.find((m) => m.$id === holderId);
  return [...new Set([creator?.name, holder?.name].filter((name): name is string => Boolean(name)))];
}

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
  const { members, holderId, holderIsPool, settlement, completed, remaining, version } = state;

  const nameOf = (memberId: string) => members.find((m) => m.$id === memberId)?.name ?? getStrings().poolLog.history.formerMember;
  const partyOf = (memberId: string): SettlementParty =>
    memberId === holderId && holderIsPool
      ? { kind: "pool", holderName: nameOf(holderId), holderIsMe: holderId === me.$id }
      : { kind: "member", memberId, displayName: nameOf(memberId), isMe: memberId === me.$id };

  // Each receiver's PromptPay ID, read once. The Pool wallet's is its receiving account, except while a
  // new Money holder is asked: nobody knows yet whose account to pay (as the pay screen, S09).
  const wallet = holderIsPool ? await getPoolWalletRow(db, tripId) : null;
  const ids = new Map<string, Promise<string | null>>();
  const storedIdOf = (memberId: string) => {
    if (memberId === holderId && holderIsPool) return Promise.resolve(wallet && !wallet.pendingHolderMemberId ? wallet.promptPayId : null);
    if (!ids.has(memberId)) ids.set(memberId, promptPayIdOf(db, tripId, memberId));
    return ids.get(memberId)!;
  };
  const mayPay = settlement !== null && tripPhaseInfo(trip, today).phase === "settling";

  const done = completed.map(
    (t): SettlementTransferView => ({
      transferId: t.$id,
      from: partyOf(t.fromMemberId),
      to: partyOf(t.toMemberId),
      satang: t.amountSatang,
      status: "received",
      receivedAt: t.receivedAt,
      receiverHasPromptPay: t.toMemberId === holderId && holderIsPool,
    }),
  );
  const todo = await Promise.all(
    remaining.map(async (t): Promise<SettlementTransferView> => {
      const id = parseStoredPromptPayId((await storedIdOf(t.toMemberId)) ?? "");
      const isPool = t.toMemberId === holderId && holderIsPool;
      return {
        transferId: transferIdOf(tripId, t),
        from: partyOf(t.fromMemberId),
        to: partyOf(t.toMemberId),
        satang: t.satang,
        status: "todo",
        receiverHasPromptPay: isPool || id !== null,
        ...(mayPay && t.fromMemberId === me.$id && id && { qr: { masked: maskPromptPayId(id), payload: promptPayPayload(id, t.satang) } }),
      };
    }),
  );
  return {
    started: settlement !== null,
    startedAt: settlement?.startedAt ?? null,
    settled: settlement !== null && remaining.length === 0,
    settledAt: settlement?.settledAt ?? null,
    version,
    canStart: settlement === null && (await starterOf(ctx, tripId)) !== null,
    starterNames: starterNamesOf(trip, members, holderId),
    transfers: [...done, ...todo],
  };
}

// ---------------------------------------------------------------- mutations

const tryAgain = (mutation: string) => new InvalidInputError(mutation, [{ path: "settlement", code: "try_again" }]);
const changed = (mutation: string) => new InvalidInputError(mutation, [{ path: "version", code: "changed" }]);
const closed = (mutation: string) => new InvalidInputError(mutation, [{ path: "trip", code: "closed" }]);
const isConflict = (error: unknown) => (error as { code?: number }).code === 409;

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

const receiveInput = z.object({
  tripId: rowId,
  transferId: z.string().regex(/^[0-9a-f]{24}$/),
  version: z.string().regex(/^[0-9a-f]{16}$/),
});

type Standing = { me: MemberRow; state: SettlementState; transfer: SettlementTransfer };

/**
 * Where the actor stands on a transfer still to make. Only its receiver (toMemberId: the Money holder
 * for the Pool wallet), not a Left member, may mark it, once the Settlement started. `changed` when the
 * transfer or the version is no longer the current one; `closed` on a Trip that accepts no changes.
 */
async function receiverStanding(ctx: Ctx, input: z.output<typeof receiveInput>): Promise<"forbidden" | "closed" | "changed" | "tryAgain" | Standing> {
  const [me, trip] = await Promise.all([writerMemberRow(ctx, input.tripId), getTripRecord(ctx.db, input.tripId)]);
  if (!me || !trip) return "forbidden";
  if (!acceptsChanges(trip)) return "closed";
  const state = await readSettlement(ctx.db, input.tripId);
  if (isTryAgain(state)) return "tryAgain";
  if (!state || !state.settlement) return "forbidden";
  const transfer = state.remaining.find((t) => transferIdOf(input.tripId, t) === input.transferId);
  if (transfer && transfer.toMemberId !== me.$id) return "forbidden";
  if (!transfer || state.version !== input.version) return "changed";
  return { me, state, transfer };
}

/**
 * The receiver marks a transfer received: it is stored, and stands. The row ID is fixed by the two
 * Members and how many transfers between them were received before, so a double tap (or two at once)
 * collides and is the same answer, while a pair that a later record change opens again can be received
 * again. When nothing is left, the Settlement is settled.
 */
export const markTransferReceived = defineMutation({
  name: "markTransferReceived",
  input: receiveInput,
  authorize: async (ctx, input) => (await receiverStanding(ctx, input)) !== "forbidden",
  run: async (ctx, input): Promise<{ transferId: string; settled: boolean }> => {
    const { db } = ctx;
    const standing = await receiverStanding(ctx, input);
    if (standing === "forbidden") throw new ForbiddenError(markTransferReceived.name);
    if (standing === "closed") throw closed(markTransferReceived.name);
    if (standing === "changed") throw changed(markTransferReceived.name);
    if (standing === "tryAgain") throw tryAgain(markTransferReceived.name);
    const { me, state, transfer } = standing;

    const earlier = state.completed.filter((t) => t.fromMemberId === transfer.fromMemberId && t.toMemberId === transfer.toMemberId).length;
    const transferId = `${input.transferId}-${earlier}`;
    try {
      await inTransaction(db, async (transactionId) => {
        await db.createRow({
          databaseId: DATABASE_ID,
          tableId: TABLES.settlementTransfers,
          rowId: transferId,
          data: {
            tripId: input.tripId,
            fromMemberId: transfer.fromMemberId,
            toMemberId: transfer.toMemberId,
            amountSatang: transfer.satang,
            receivedAt: new Date().toISOString(),
            receivedByMemberId: me.$id,
          },
          transactionId,
        });
        await addChange(
          db,
          {
            rowId: transferId,
            tripId: input.tripId,
            memberId: me.$id,
            memberName: me.name,
            action: "settlement_transfer_received",
            targetId: transferId,
            fields: [{ field: "amountSatang", after: transfer.satang, memberId: transfer.fromMemberId }],
          },
          transactionId,
        );
      });
    } catch (error) {
      // The same transfer, marked at the same time: it is received once, and this is the same answer.
      if (!isConflict(error)) throw error;
    }
    return { transferId, settled: await settleIfDone(db, input.tripId, me) };
  },
});

/**
 * After a transfer is received: if nothing is left, write settledAt and the settled row. Two last
 * transfers received at once both see nothing left; the settled row's fixed ID (by how many were
 * received) lets only one write it. True when nothing is left.
 */
async function settleIfDone(db: Db, tripId: string, me: MemberRow): Promise<boolean> {
  const state = await readSettlement(db, tripId);
  // Not sure now: the Settlement screen works `settled` out again when it is read.
  if (!state || isTryAgain(state) || state.remaining.length > 0) return false;
  const now = new Date().toISOString();
  try {
    await inTransaction(db, async (transactionId) => {
      await addChange(
        db,
        {
          rowId: fixedId(tripId, "settled", String(state.completed.length)),
          tripId,
          memberId: me.$id,
          memberName: me.name,
          action: "settlement_settled",
          targetId: tripId,
        },
        transactionId,
      );
      await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.settlements, rowId: tripId, data: { settledAt: now }, transactionId });
    });
  } catch (error) {
    if (!isConflict(error)) throw error;
  }
  return true;
}
