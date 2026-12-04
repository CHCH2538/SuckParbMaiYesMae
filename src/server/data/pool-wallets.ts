import "server-only";
import { Query, type Models } from "node-appwrite";
import { z } from "zod";
import { parsePromptPayId } from "@/domain/promptpay-id";
import { defineMutation, type MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";
import { creatorOfOpenTrip, rowId } from "./trips";

/**
 * Pool wallets (SUC-9): who the Money holder is, and the PromptPay ID every QR pays into.
 * The PromptPay ID is never logged and never sent to the browser here.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type PoolWalletRow = Models.Row & { tripId: string; moneyHolderMemberId: string; promptPayId: string };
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

/**
 * The Money holder is fixed once the first payment into the Pool wallet is confirmed.
 * Kept on an object so tests can stand in for the payments that don't exist yet.
 */
export const moneyHolderLock: {
  /**
   * True once any payment into the Pool wallet is confirmed. Always false today: there is nothing to
   * pay yet. Collections (SUC-10) must make this read its confirmed payments when it adds them.
   */
  hasConfirmedPayment(db: Ctx["db"], tripId: string): Promise<boolean>;
} = {
  async hasConfirmedPayment() {
    return false;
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

const promptPayId = z.string().transform((value, ctx) => {
  const parsed = parsePromptPayId(value);
  if (!parsed) {
    ctx.addIssue({ code: "custom", message: "not a PromptPay ID" });
    return z.NEVER;
  }
  return parsed.value;
});

/**
 * The Trip creator makes another Member the Money holder, with that Member's own PromptPay ID
 * (every QR pays into it). Only a Member who signed in with LINE, and only until the first payment
 * into the Pool wallet is confirmed.
 */
export const changeMoneyHolder = defineMutation({
  name: "changeMoneyHolder",
  input: z.object({ tripId: rowId, memberId: rowId, promptPayId }),
  authorize: async (ctx, input) => {
    if (!(await creatorOfOpenTrip(ctx, input.tripId))) return false;
    if (await moneyHolderLock.hasConfirmedPayment(ctx.db, input.tripId)) return false;
    const member = await getMemberOfTrip(ctx.db, input.tripId, input.memberId);
    return member !== null && member.userId !== null;
  },
  run: async ({ db }, input) => {
    const wallet = await getPoolWalletRow(db, input.tripId);
    if (!wallet) throw new Error("Pool wallet missing");
    await db.updateRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.poolWallets,
      rowId: wallet.$id,
      data: { moneyHolderMemberId: input.memberId, promptPayId: input.promptPayId },
    });
  },
});
