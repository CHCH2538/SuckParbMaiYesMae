import "server-only";
import { Query, type Models } from "node-appwrite";
import { z } from "zod";
import { maskPromptPayId, parsePromptPayId, type MaskedPromptPayId, type PromptPayId } from "@/domain/promptpay-id";
import { bangkokDay } from "@/domain/thai-date";
import { requireFreshSignIn } from "../auth/fresh-sign-in";
import { openPromptPayId } from "../crypto/promptpay-cipher";
import { listRepaymentRows } from "./advance-repayments";
import { addChange } from "./change-history";
import { isLeftMember } from "./collections";
import { shownName } from "./member-name";
import { defineMutation, ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { hasConfirmedPayment } from "./payments";
import { listExpenseRows } from "./pool-expenses";
import { maskedAccountOf, receivingAccountFields, receivingAccountOf, sealedReceivingAccount, tripPromptPayIdOf } from "./receiving-account";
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
type MemberRow = Models.Row & { tripId: string; userId: string | null; name: string; leftAt?: string | null };

export async function getPoolWalletRow(db: Ctx["db"], tripId: string): Promise<PoolWalletRow | null> {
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
 * The Money holder is fixed once any money has moved through the Pool wallet: a confirmed payment in,
 * or a Pool expense or an Advance pay-back out (what the Pool log and poolWalletOf count). The Settlement
 * gives the Pool wallet's money and its Shortfall to whoever is Money holder now, so a change after that
 * would hand one person's money or Shortfall to another (SUC-56 M2). The one place this rule lives:
 * proposeMoneyHolder, acceptMoneyHolder and S16 (listMembersFor) all ask it.
 * Kept on an object so tests can stand in for it.
 */
export const moneyHolderLock: {
  hasMoneyMoved(db: Ctx["db"], tripId: string): Promise<boolean>;
} = {
  hasMoneyMoved: async (db, tripId) => {
    const [paidIn, expenses, repayments] = await Promise.all([
      hasConfirmedPayment(db, tripId),
      listExpenseRows(db, tripId),
      listRepaymentRows(db, tripId),
    ]);
    return paidIn || expenses.length > 0 || repayments.length > 0;
  },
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
  // A Left member is read-only (SUC-26): they never answer a request, even one left over from before.
  if (!trip || !acceptsChanges(trip) || !wallet || !me || isLeftMember(me) || pendingOf(wallet) !== me.$id) return null;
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
 * until they accept. Asking someone else replaces the request. Only until money first moves through
 * the Pool wallet (moneyHolderLock).
 */
export const proposeMoneyHolder = defineMutation({
  name: "proposeMoneyHolder",
  input: z.object({ tripId: rowId, memberId: rowId }),
  authorize: async (ctx, input) => {
    if (!(await creatorOfOpenTrip(ctx, input.tripId))) return false;
    if (await moneyHolderLock.hasMoneyMoved(ctx.db, input.tripId)) return false;
    const [member, holderId] = await Promise.all([
      getMemberOfTrip(ctx.db, input.tripId, input.memberId),
      getMoneyHolderMemberId(ctx.db, input.tripId),
    ]);
    return member !== null && member.userId !== null && !isLeftMember(member) && member.$id !== holderId;
  },
  run: async ({ db }, input) => {
    // Checked again just before the write: money may have moved since authorize.
    if (await moneyHolderLock.hasMoneyMoved(db, input.tripId)) throw new ForbiddenError("proposeMoneyHolder");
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
  // Accepting sets where Pool money goes, so it needs a LINE sign-in in the last 10 minutes (SUC-48),
  // `reauth` otherwise. Anyone who wasn't asked is just "not allowed".
  authorize: async (ctx, input) => {
    if (!(await openRequestFor(ctx, input.tripId))) return false;
    if (await moneyHolderLock.hasMoneyMoved(ctx.db, input.tripId)) return false;
    requireFreshSignIn(ctx.actor, "acceptMoneyHolder");
    return true;
  },
  run: async (ctx, input) => {
    // Re-read just before writing: the request may have been cancelled or the lock reached since.
    const request = await openRequestFor(ctx, input.tripId);
    if (!request || (await moneyHolderLock.hasMoneyMoved(ctx.db, input.tripId))) throw new ForbiddenError("acceptMoneyHolder");
    requireFreshSignIn(ctx.actor, "acceptMoneyHolder");
    const { moneyHolderMemberId, promptPayId: oldPromptPayId, holderSince = null } = request.wallet;
    const sealedId = sealedReceivingAccount("acceptMoneyHolder", "pool_wallets.promptPayId", input.promptPayId);
    // holderSince changes in the same write as the holder: a Slip check never sees one without the other.
    await ctx.db.updateRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.poolWallets,
      rowId: request.wallet.$id,
      data: {
        moneyHolderMemberId: request.me.$id,
        promptPayId: sealedId,
        pendingHolderMemberId: null,
        holderSince: new Date().toISOString(),
      },
    });
    // And once more after writing: money that moved in the meantime went through the old Money holder,
    // so the change is put back and refused.
    if (await moneyHolderLock.hasMoneyMoved(ctx.db, input.tripId)) {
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

// ---------------------------------------------------------------- SUC-48: the receiving account

/** The actor's Member row when they are the current Money holder of an open Trip, with the wallet. */
async function currentHolderOf(ctx: Ctx, tripId: string) {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const [trip, wallet, me] = await Promise.all([
    getTripRecord(ctx.db, tripId),
    getPoolWalletRow(ctx.db, tripId),
    getMemberByUser(ctx.db, tripId, ctx.actor.userId),
  ]);
  if (!trip || !acceptsChanges(trip) || !wallet || !me || wallet.moneyHolderMemberId !== me.$id) return null;
  return { wallet, me };
}

/**
 * The current Money holder changes the receiving account, typed or from their own bank QR, at any time
 * (SUC-48): before or after payments are confirmed. Who the Money holder is stays locked as before; the
 * Trip creator can't change someone else's account. Payments already confirmed are untouched. The same
 * account again is refused (`same`), comparing the whole ID. Change history keeps the masked values.
 */
export const changeReceivingAccount = defineMutation({
  name: "changeReceivingAccount",
  input: z
    .object({ tripId: rowId, ...receivingAccountFields })
    .transform((sent, ctx) => ({ tripId: sent.tripId, promptPayId: receivingAccountOf(sent, ctx) })),
  // Only the Money holder, signed in with LINE in the last 10 minutes (`reauth` otherwise, before `same`
  // can say anything about the number on file). Anyone else is just "not allowed".
  authorize: async (ctx, input) => {
    if ((await currentHolderOf(ctx, input.tripId)) === null) return false;
    requireFreshSignIn(ctx.actor, "changeReceivingAccount");
    return true;
  },
  run: async (ctx, input) => {
    // Checked again just before the write, not only in authorize.
    const holder = await currentHolderOf(ctx, input.tripId);
    if (!holder) throw new ForbiddenError("changeReceivingAccount");
    requireFreshSignIn(ctx.actor, "changeReceivingAccount");
    const { wallet, me } = holder;
    const current = openPromptPayId("pool_wallets.promptPayId", wallet.promptPayId);
    if (current === input.promptPayId) {
      throw new InvalidInputError("changeReceivingAccount", [{ path: "promptPayId", code: "same" }]);
    }
    const sealedId = sealedReceivingAccount("changeReceivingAccount", "pool_wallets.promptPayId", input.promptPayId);
    const { db } = ctx;
    const { $id: transactionId } = await db.createTransaction();
    try {
      await db.updateRow({
        databaseId: DATABASE_ID,
        tableId: TABLES.poolWallets,
        rowId: wallet.$id,
        data: { promptPayId: sealedId },
        transactionId,
      });
      await addChange(
        db,
        {
          tripId: input.tripId,
          memberId: me.$id,
          memberName: me.name,
          action: "promptpay_changed",
          targetId: input.tripId,
          fields: [{ field: "promptPayId", before: maskedAccountOf(current), after: maskedAccountOf(input.promptPayId) }],
        },
        transactionId,
      );
      await db.updateTransaction({ transactionId, commit: true });
    } catch (error) {
      await db.updateTransaction({ transactionId, rollback: true }).catch(() => undefined);
      throw error;
    }
  },
});

/** The receiving account as its Money holder sees it on the change screen: masked. Null for anyone else. */
export async function getReceivingAccountFor(
  ctx: Ctx,
  tripId: string,
): Promise<{ kind: PromptPayId["kind"]; masked: MaskedPromptPayId; last4: string } | null> {
  const holder = await currentHolderOf(ctx, tripId);
  const id = holder && tripPromptPayIdOf(holder.wallet.promptPayId);
  return id ? { kind: id.kind, masked: maskPromptPayId(id), last4: id.value.slice(-4) } : null;
}

/** How long Members see that the receiving account changed (S09 pay, the Collection screen). */
export const ACCOUNT_CHANGED_NOTICE_MS = 7 * 24 * 60 * 60_000;

type ChangeRow = Models.Row & { memberName: string | null };

/**
 * The latest change of the receiving account, while it is under 7 days old: who changed it and the
 * Bangkok day. Never an ID, not even masked. Null otherwise.
 */
export async function getAccountChangedNotice(db: Ctx["db"], tripId: string, now = Date.now()): Promise<{ holderName: string; changedOn: string } | null> {
  const { rows } = await db.listRows<ChangeRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.changeHistory,
    queries: [Query.equal("tripId", tripId), Query.equal("action", "promptpay_changed"), Query.orderDesc("$createdAt"), Query.limit(1)],
    total: false,
  });
  const latest = rows[0];
  if (!latest || now - Date.parse(latest.$createdAt) >= ACCOUNT_CHANGED_NOTICE_MS) return null;
  return { holderName: latest.memberName ? shownName(latest.memberName) : "", changedOn: bangkokDay(latest.$createdAt) };
}
