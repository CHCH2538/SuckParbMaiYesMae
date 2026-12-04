import "server-only";
import { ID, Query, type Models } from "node-appwrite";
import { z } from "zod";
import { maskPromptPayId, parseStoredPromptPayId, type MaskedPromptPayId, type PromptPayId } from "@/domain/promptpay-id";
import { promptPayPayload } from "@/domain/promptpay-qr";
import { bangkokToday, tripPhaseInfo } from "@/domain/trip-phase";
import { balancesOf, listBalanceRows } from "./balance";
import { actorMemberRow, listMemberRows } from "./collections";
import { defineMutation, InvalidInputError, type MutationContext } from "./mutation";
import { receivingAccountFields, receivingAccountOf } from "./receiving-account";
import { DATABASE_ID, TABLES } from "./schema";
import { getTripRecord, rowId } from "./trips";

/**
 * A person's own PromptPay for Settlement transfers to them (SUC-38). It belongs to their account (their
 * LINE user ID), not to a Trip, so it is set once and reused in every Trip. Only the PromptPay ID is
 * kept: no QR image, bank or account name. Only Members who owe this person in a Trip's Settling phase
 * get it, inside a QR (getPayeePromptPayFor); the person sees their own masked; nobody else, nothing
 * else (no other read, no log, no bot message) ever reads this table.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type AccountPromptPayRow = Models.Row & { userId: string; promptPayId: string };

async function rowOf(db: Ctx["db"], userId: string): Promise<AccountPromptPayRow | null> {
  const { rows } = await db.listRows<AccountPromptPayRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.accountPromptPay,
    queries: [Query.equal("userId", userId), Query.limit(1)],
    total: false,
  });
  return rows[0] ?? null;
}

const isConflict = (error: unknown) => (error as { code?: number }).code === 409;

/**
 * Sets or changes the actor's own PromptPay, typed or from their own bank QR, validated exactly as the
 * Money holder's (receiving-account.ts). The row is always the session's: nothing in the input names
 * whose it is. A Left member may set theirs: they may still be owed money. The number already on file is
 * refused as `same` (as the Money holder's change). Returns which toast fits: a first one, or a change.
 */
export const setMyPromptPay = defineMutation({
  name: "setMyPromptPay",
  input: z.object(receivingAccountFields).transform((sent, ctx) => ({ promptPayId: receivingAccountOf(sent, ctx) })),
  authorize: (ctx) => ctx.actor !== null,
  run: async ({ actor, db }, input): Promise<"saved" | "changed"> => {
    const userId = actor!.userId;
    const update = async (row: AccountPromptPayRow) => {
      if (row.promptPayId === input.promptPayId) throw new InvalidInputError("setMyPromptPay", [{ path: "promptPayId", code: "same" }]);
      await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.accountPromptPay, rowId: row.$id, data: { promptPayId: input.promptPayId } });
      return "changed" as const;
    };
    const existing = await rowOf(db, userId);
    if (existing) return update(existing);
    try {
      await db.createRow({ databaseId: DATABASE_ID, tableId: TABLES.accountPromptPay, rowId: ID.unique(), data: { userId, promptPayId: input.promptPayId } });
      return "saved";
    } catch (error) {
      // A second tab set one in between: the unique index on userId refused this one; change that row.
      const raced = isConflict(error) ? await rowOf(db, userId) : null;
      if (!raced) throw error;
      return update(raced);
    }
  },
});

/** Removes the actor's own PromptPay: the row is deleted, not blanked. Nothing to remove is fine. */
export const removeMyPromptPay = defineMutation({
  name: "removeMyPromptPay",
  input: z.object({}),
  authorize: (ctx) => ctx.actor !== null,
  run: async ({ actor, db }) => {
    const row = await rowOf(db, actor!.userId);
    if (!row) return;
    try {
      await db.deleteRow({ databaseId: DATABASE_ID, tableId: TABLES.accountPromptPay, rowId: row.$id });
    } catch (error) {
      if ((error as { code?: number }).code !== 404) throw error;
    }
  },
});

/** The actor's own PromptPay, masked, for their settings screen. Null when signed out or none is set. */
export async function getMyPromptPayFor(ctx: Ctx): Promise<{ kind: PromptPayId["kind"]; masked: MaskedPromptPayId; last4: string } | null> {
  if (!ctx.actor) return null;
  const row = await rowOf(ctx.db, ctx.actor.userId);
  const id = row && parseStoredPromptPayId(row.promptPayId);
  return id ? { kind: id.kind, masked: maskPromptPayId(id), last4: id.value.slice(-4) } : null;
}

/**
 * THE Settlement gate: true when `fromMemberId` currently owes `toMemberId` money in the Trip's
 * Settlement. Until SUC-27's Settlement transfers exist this is the stand-in rule: `from`'s Balance is
 * negative and `to`'s is positive. SUC-27 replaces this body with "the Settlement has a transfer from
 * `from` to `to`", and nothing else changes.
 */
export async function owesInSettlement(db: Ctx["db"], tripId: string, fromMemberId: string, toMemberId: string): Promise<boolean> {
  const balances = balancesOf([fromMemberId, toMemberId], await listBalanceRows(db, tripId));
  return (balances.get(fromMemberId)?.balanceSatang ?? 0) < 0 && (balances.get(toMemberId)?.balanceSatang ?? 0) > 0;
}

export type PayeePromptPayView = {
  payee: { memberId: string; displayName: string; maskedPromptPayId: MaskedPromptPayId };
  /** The PromptPay QR payload to the payee, with no amount (SUC-27 adds the transfer's). */
  payload: string;
};

/**
 * The payee's PromptPay as a QR, for the actor to pay them in the Settlement (SUC-38). Null unless all
 * hold: the actor is a Member of the Trip (a Left member too: their Balance still counts); the Trip is in
 * its Settling phase (not Closed, not archived); the payee is another Member of the same Trip, with an
 * account; the actor owes the payee (owesInSettlement); and the payee has set a PromptPay. The number is
 * read only after every check passes, and leaves only inside the payload and masked.
 */
export async function getPayeePromptPayFor(ctx: Ctx, tripId: string, payeeMemberId: string, today: string = bangkokToday()): Promise<PayeePromptPayView | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success || !rowId.safeParse(payeeMemberId).success) return null;
  const { db } = ctx;
  const me = await actorMemberRow(ctx, tripId);
  if (!me || me.$id === payeeMemberId) return null;
  const [trip, members] = await Promise.all([getTripRecord(db, tripId), listMemberRows(db, tripId)]);
  if (!trip || trip.archivedAt !== null || tripPhaseInfo(trip, today).phase !== "settling") return null;
  const payee = members.find((m) => m.$id === payeeMemberId);
  if (!payee?.userId) return null;
  if (!(await owesInSettlement(db, tripId, me.$id, payee.$id))) return null;

  const row = await rowOf(db, payee.userId);
  const id = row && parseStoredPromptPayId(row.promptPayId);
  if (!id) return null;
  return { payee: { memberId: payee.$id, displayName: payee.name, maskedPromptPayId: maskPromptPayId(id) }, payload: promptPayPayload(id) };
}
