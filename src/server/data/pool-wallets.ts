import "server-only";
import { Query, type Models } from "node-appwrite";
import { z } from "zod";
import { parsePromptPayId } from "@/domain/promptpay-id";
import { defineMutation, ForbiddenError, type MutationContext } from "./mutation";
import { hasConfirmedPayment } from "./payments";
import { DATABASE_ID, TABLES } from "./schema";
import { acceptsChanges, creatorOfOpenTrip, getTripRecord, rowId } from "./trips";

/**
 * Pool wallets (SUC-9): who the Money holder is, and the PromptPay ID every QR pays into.
 * The PromptPay ID is never logged and never sent to the browser here.
 *
 * Changing the Money holder takes two people: the Trip creator asks a Member (propose), and only
 * that Member, signed in, enters their own PromptPay ID and accepts. Until then nothing changes.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type PoolWalletRow = Models.Row & {
  tripId: string;
  moneyHolderMemberId: string;
  promptPayId: string;
  /** The Member the Trip creator asked to take over, until they accept or decline. */
  pendingHolderMemberId?: string | null;
  /** When the current Money holder took over. Missing on older rows: since the Trip began. */
  holderSince?: string | null;
};
type MemberRow = Models.Row & { tripId: string; userId: string | null; name: string };

async function getPoolWalletRow(db: Ctx["db"], tripId: string): Promise<PoolWalletRow | null> {
  const { rows } = await db.listRows<PoolWalletRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.poolWallets,
    queries: [Query.equal("tripId", tripId), Query.limit(1)],
    total: false,
  });
  return rows[0] ?? null;
}

const pendingOf = (wallet: PoolWalletRow | null) => wallet?.pendingHolderMemberId ?? null;

/** The Member who is the Trip's Money holder. */
export async function getMoneyHolderMemberId(db: Ctx["db"], tripId: string): Promise<string | null> {
  return (await getPoolWalletRow(db, tripId))?.moneyHolderMemberId ?? null;
}

/** The Money holder's name as the Trip knows them (the bot's "app" card), or null. */
export async function getMoneyHolderName(db: Ctx["db"], tripId: string): Promise<string | null> {
  const memberId = await getMoneyHolderMemberId(db, tripId);
  if (!memberId) return null;
  try {
    const row = await db.getRow<MemberRow>({ databaseId: DATABASE_ID, tableId: TABLES.members, rowId: memberId });
    return row.tripId === tripId ? row.name : null;
  } catch (error) {
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}

/** The Member asked to become Money holder, if a request is open. */
export async function getPendingHolderMemberId(db: Ctx["db"], tripId: string): Promise<string | null> {
  return pendingOf(await getPoolWalletRow(db, tripId));
}

/**
 * The Money holder is fixed once the first payment into the Pool wallet is confirmed.
 * Kept on an object so tests can stand in for confirmed payments.
 */
export const moneyHolderLock: {
  /** True once any payment into the Pool wallet is confirmed (payments.ts, SUC-10). */
  hasConfirmedPayment(db: Ctx["db"], tripId: string): Promise<boolean>;
} = {
  hasConfirmedPayment: (db, tripId) => hasConfirmedPayment(db, tripId),
};

async function getMemberOfTrip(db: Ctx["db"], tripId: string, memberId: string): Promise<MemberRow | null> {
  try {
    const row = await db.getRow<MemberRow>({ databaseId: DATABASE_ID, tableId: TABLES.members, rowId: memberId });
    return row.tripId === tripId ? row : null;
  } catch (error) {
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}

async function getMemberByUser(db: Ctx["db"], tripId: string, userId: string): Promise<MemberRow | null> {
  const { rows } = await db.listRows<MemberRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.members,
    queries: [Query.equal("tripId", tripId), Query.equal("userId", userId), Query.limit(1)],
    total: false,
  });
  return rows[0] ?? null;
}

async function setPending(db: Ctx["db"], wallet: PoolWalletRow, memberId: string | null) {
  await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.poolWallets, rowId: wallet.$id, data: { pendingHolderMemberId: memberId } });
}

/**
 * Whether the actor is being asked to become Money holder of a Trip that is still open, and the
 * request still stands. Returns their Member ID and the wallet so callers can act on it.
 */
async function openRequestFor(ctx: Ctx, tripId: string) {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const [trip, wallet, me] = await Promise.all([
    getTripRecord(ctx.db, tripId),
    getPoolWalletRow(ctx.db, tripId),
    getMemberByUser(ctx.db, tripId, ctx.actor.userId),
  ]);
  if (!trip || !acceptsChanges(trip) || !wallet || !me || pendingOf(wallet) !== me.$id) return null;
  return { trip, wallet, me };
}

/** S16 / Trip home: the request the actor has to answer, with names only. Null when there is none. */
export async function getMoneyHolderRequestFor(ctx: Ctx, tripId: string): Promise<{ requestedBy: string; currentHolder: string } | null> {
  const request = await openRequestFor(ctx, tripId);
  if (!request) return null;
  const [creator, holder] = await Promise.all([
    getMemberByUser(ctx.db, tripId, request.trip.creatorUserId),
    getMemberOfTrip(ctx.db, tripId, request.wallet.moneyHolderMemberId),
  ]);
  return { requestedBy: creator?.name ?? "", currentHolder: holder?.name ?? "" };
}

/** Cleared when the asked Member leaves the Trip (members.ts removeMember). */
export async function clearPendingHolderIf(db: Ctx["db"], tripId: string, memberId: string): Promise<void> {
  const wallet = await getPoolWalletRow(db, tripId);
  if (wallet && pendingOf(wallet) === memberId) await setPending(db, wallet, null);
}

const promptPayId = z.string().transform((value, ctx) => {
  const parsed = parsePromptPayId(value);
  if (!parsed) {
    ctx.addIssue({ code: "custom", message: "not a PromptPay ID" });
    return z.NEVER;
  }
  return parsed.value;
});

const tripInput = z.object({ tripId: rowId });

/**
 * The Trip creator asks a Member who signed in with LINE to become Money holder. Nothing changes
 * until they accept. Asking someone else replaces the request. Only until the first payment into
 * the Pool wallet is confirmed.
 */
export const proposeMoneyHolder = defineMutation({
  name: "proposeMoneyHolder",
  input: z.object({ tripId: rowId, memberId: rowId }),
  authorize: async (ctx, input) => {
    if (!(await creatorOfOpenTrip(ctx, input.tripId))) return false;
    if (await moneyHolderLock.hasConfirmedPayment(ctx.db, input.tripId)) return false;
    const [member, holderId] = await Promise.all([
      getMemberOfTrip(ctx.db, input.tripId, input.memberId),
      getMoneyHolderMemberId(ctx.db, input.tripId),
    ]);
    return member !== null && member.userId !== null && member.$id !== holderId;
  },
  run: async ({ db }, input) => {
    const wallet = await getPoolWalletRow(db, input.tripId);
    if (!wallet) throw new Error("Pool wallet missing");
    await setPending(db, wallet, input.memberId);
  },
});

/**
 * The asked Member accepts with their own PromptPay ID. The holder, the PromptPay ID and the
 * cleared request are one row update, so they change together or not at all.
 */
export const acceptMoneyHolder = defineMutation({
  name: "acceptMoneyHolder",
  input: z.object({ tripId: rowId, promptPayId }),
  authorize: async (ctx, input) => {
    if (!(await openRequestFor(ctx, input.tripId))) return false;
    return !(await moneyHolderLock.hasConfirmedPayment(ctx.db, input.tripId));
  },
  run: async (ctx, input) => {
    // Re-read just before writing: the request may have been cancelled or the lock reached since.
    const request = await openRequestFor(ctx, input.tripId);
    if (!request || (await moneyHolderLock.hasConfirmedPayment(ctx.db, input.tripId))) throw new ForbiddenError("acceptMoneyHolder");
    const { moneyHolderMemberId, promptPayId: oldPromptPayId, holderSince = null } = request.wallet;
    // holderSince changes in the same write as the holder: a Slip check never sees one without the other.
    await ctx.db.updateRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.poolWallets,
      rowId: request.wallet.$id,
      data: {
        moneyHolderMemberId: request.me.$id,
        promptPayId: input.promptPayId,
        pendingHolderMemberId: null,
        holderSince: new Date().toISOString(),
      },
    });
    // And once more after writing: a payment confirmed in the meantime went to the old Money holder,
    // so the change is put back and refused.
    if (await moneyHolderLock.hasConfirmedPayment(ctx.db, input.tripId)) {
      await ctx.db.updateRow({
        databaseId: DATABASE_ID,
        tableId: TABLES.poolWallets,
        rowId: request.wallet.$id,
        data: { moneyHolderMemberId, promptPayId: oldPromptPayId, pendingHolderMemberId: null, holderSince },
      });
      throw new ForbiddenError("acceptMoneyHolder");
    }
  },
});

/** The Trip creator withdraws the request. */
export const cancelMoneyHolderRequest = defineMutation({
  name: "cancelMoneyHolderRequest",
  input: tripInput,
  authorize: async (ctx, input) => {
    if (!(await creatorOfOpenTrip(ctx, input.tripId))) return false;
    return (await getPendingHolderMemberId(ctx.db, input.tripId)) !== null;
  },
  run: async ({ db }, input) => {
    const wallet = await getPoolWalletRow(db, input.tripId);
    if (wallet) await setPending(db, wallet, null);
  },
});

/** The asked Member says no. */
export const declineMoneyHolderRequest = defineMutation({
  name: "declineMoneyHolderRequest",
  input: tripInput,
  authorize: async (ctx, input) => (await openRequestFor(ctx, input.tripId)) !== null,
  run: async (ctx, input) => {
    // Only clear the request if it is still this Member's (the creator may have asked someone else).
    const request = await openRequestFor(ctx, input.tripId);
    if (request) await setPending(ctx.db, request.wallet, null);
  },
});
