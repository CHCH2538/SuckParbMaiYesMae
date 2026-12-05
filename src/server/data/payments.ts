import "server-only";
import { createHash } from "node:crypto";
import { ID, Query, type Models } from "node-appwrite";
import { z } from "zod";
import { isPayingEarly } from "@/domain/collections";
import type { Satang } from "@/domain/money";
import { maskPromptPayId, parseStoredPromptPayId, type MaskedPromptPayId } from "@/domain/promptpay-id";
import { promptPayPayload } from "@/domain/promptpay-qr";
import { bangkokToday } from "@/domain/trip-phase";
import { openPromptPayId } from "../crypto/promptpay-cipher";
import { addChange } from "./change-history";
import {
  actorMemberRow,
  creatorOrMoneyHolderOfOpenTrip,
  getCollectionRow,
  isLeftMember,
  listMemberRows,
  owedSatangOf,
  poolWalletRoles,
  standingOf,
} from "./collections";
import { bahtAmount, choice, receivedDate } from "./fields";
import { defineMutation, ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";
import { acceptsSlips } from "./settlement";
import { acceptsChanges, getTripRecord, rowId } from "./trips";

/**
 * Payments into the Pool wallet (SUC-10, SUC-11). A confirmed payment is money in: the Pool log's
 * "เงินเข้า" entries are the confirmed payments (no separate table). An overpayment is recorded in
 * full; the excess stays in the Member's Balance and never lowers another Collection.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type PaymentRow = Models.Row & {
  tripId: string;
  collectionId: string;
  memberId: string;
  amountSatang: number;
  status: "waiting" | "confirmed";
};
type PoolWalletRow = Models.Row & {
  tripId: string;
  moneyHolderMemberId: string;
  promptPayId: string;
  pendingHolderMemberId?: string | null;
};

async function anyPayment(db: Ctx["db"], queries: string[]): Promise<boolean> {
  const { rows } = await db.listRows<PaymentRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.payments,
    queries: [...queries, Query.select(["$id"]), Query.limit(1)],
    total: false,
  });
  return rows.length > 0;
}

/**
 * True when the Member has a payment (waiting or confirmed) or a Slip that is not rejected (a draft,
 * waiting or confirmed one): they can't be removed, or a Slip would become a payment for nobody
 * (SUC-56 M3). A rejected Slip counts for nothing.
 */
export async function hasMoneyRecorded(db: Ctx["db"], tripId: string, memberId: string): Promise<boolean> {
  if (await anyPayment(db, [Query.equal("tripId", tripId), Query.equal("memberId", memberId)])) return true;
  const { rows } = await db.listRows({
    databaseId: DATABASE_ID,
    tableId: TABLES.slips,
    queries: [
      Query.equal("tripId", tripId),
      Query.equal("memberId", memberId),
      Query.equal("status", ["draft", "waiting", "confirmed"]),
      Query.select(["$id"]),
      Query.limit(1),
    ],
    total: false,
  });
  return rows.length > 0;
}

/** True once any payment into the Trip's Pool wallet is confirmed: the Money holder is then fixed. */
export function hasConfirmedPayment(db: Ctx["db"], tripId: string): Promise<boolean> {
  return anyPayment(db, [Query.equal("tripId", tripId), Query.equal("status", "confirmed")]);
}

/**
 * Slips waiting for the Money holder in a Trip (S14's queue), and whose they are (Member IDs, each once).
 * For the Money holder's own eyes only: the bot shows it in their 1:1 status reply, never in a group.
 * A Slip for a Collection waits as a waiting payment; one with no Collection has no payment until it is
 * confirmed, so those are counted from the Slips themselves.
 */
export async function countPendingApprovals(db: Ctx["db"], tripId: string): Promise<{ count: number; memberIds: string[] }> {
  const waiting = (tableId: string) =>
    db.listRows<Models.Row & { memberId: string; collectionId?: string | null }>({
      databaseId: DATABASE_ID,
      tableId,
      queries: [Query.equal("tripId", tripId), Query.equal("status", "waiting"), Query.select(["$id", "memberId", "collectionId"]), Query.limit(1000)],
      total: false,
    });
  const [{ rows: payments }, { rows: slips }] = await Promise.all([waiting(TABLES.payments), waiting(TABLES.slips)]);
  const rows = [...payments, ...slips.filter((s) => !s.collectionId)];
  return { count: rows.length, memberIds: [...new Set(rows.map((p) => p.memberId))] };
}

// ---------------------------------------------------------------- reads

export type PayView =
  | {
      state: "owes";
      /** What the Member still owes for this Collection: the QR's exact amount. */
      satang: Satang;
      /** The PromptPay QR payload, built here from the stored PromptPay ID. Becomes the QR image only. */
      payload: string;
      holder: { displayName: string; maskedPromptPayId: MaskedPromptPayId };
      collection: { number: number; name: string | null; dueDate: string };
      isEarly: boolean;
    }
  /** Paid, exempt, or nothing left to pay. */
  | { state: "nothing" }
  /** A Slip waits for the Money holder: the Member is not asked to pay again (SUC-13). */
  | { state: "slip_waiting" }
  /** A new Money holder is asked and hasn't answered: whose account the QR should pay is unknown, so no QR. */
  | { state: "holder_changing" }
  /** SUC-56: a Closed or archived Trip records no payment, so offering a QR would take money that is never recorded. */
  | { state: "trip_ended" }
  /** SUC-26: a Left member sends no Slip, so gets no QR: the Money holder records what they pay. */
  | { state: "view_only" };

/**
 * S09: the viewer's own amount still owed for a Collection, and the QR to pay it. Members only (null
 * otherwise). The amount comes from the records, never from the request; the raw PromptPay ID never
 * leaves this function except inside the payload.
 */
export async function getPayFor(ctx: Ctx, tripId: string, collectionId: string, today: string = bangkokToday()): Promise<PayView | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success || !rowId.safeParse(collectionId).success) return null;
  const { db } = ctx;
  const me = await actorMemberRow(ctx, tripId);
  if (!me) return null;
  const [collection, trip] = await Promise.all([getCollectionRow(db, tripId, collectionId), getTripRecord(db, tripId)]);
  if (!collection || !trip) return null;
  // The same rule the Slip and recordPayment paths use: no QR where a payment can never be recorded.
  if (!acceptsChanges(trip)) return { state: "trip_ended" };
  if (isLeftMember(me)) return { state: "view_only" };

  const [owedSatang, { rows: mine }] = await Promise.all([
    owedSatangOf(db, collection, me.$id),
    db.listRows<PaymentRow>({
      databaseId: DATABASE_ID,
      tableId: TABLES.payments,
      queries: [Query.equal("collectionId", collectionId), Query.equal("memberId", me.$id), Query.limit(100)],
      total: false,
    }),
  ]);
  const { remainingSatang } = standingOf(owedSatang, mine);
  if (remainingSatang === 0) return { state: "nothing" };
  if (mine.some((p) => p.status === "waiting")) return { state: "slip_waiting" };

  const [{ rows: wallets }, members, { rows: collections }] = await Promise.all([
    db.listRows<PoolWalletRow>({
      databaseId: DATABASE_ID,
      tableId: TABLES.poolWallets,
      queries: [Query.equal("tripId", tripId), Query.limit(1)],
      total: false,
    }),
    listMemberRows(db, tripId),
    db.listRows<Models.Row & { dueDate: string }>({
      databaseId: DATABASE_ID,
      tableId: TABLES.collections,
      queries: [Query.equal("tripId", tripId), Query.select(["$id", "dueDate"]), Query.limit(100)],
      total: false,
    }),
  ]);
  const wallet = wallets[0];
  if (wallet?.pendingHolderMemberId) return { state: "holder_changing" };
  const promptPayId = wallet ? parseStoredPromptPayId(openPromptPayId("pool_wallets.promptPayId", wallet.promptPayId)) : null;
  const holder = wallet ? members.find((m) => m.$id === wallet.moneyHolderMemberId) : undefined;
  if (!promptPayId || !holder) throw new Error("Pool wallet has no usable PromptPay ID");

  return {
    state: "owes",
    satang: remainingSatang,
    payload: promptPayPayload(promptPayId, remainingSatang),
    holder: { displayName: holder.name, maskedPromptPayId: maskPromptPayId(promptPayId) },
    collection: { number: collection.number, name: collection.name, dueDate: collection.dueDate },
    isEarly: isPayingEarly({
      dueDate: collection.dueDate,
      otherDueDates: collections.filter((c) => c.$id !== collectionId).map((c) => c.dueDate),
      today,
    }),
  };
}

// ---------------------------------------------------------------- mutations

/**
 * SUC-56 M5: the payment's row ID, from the record form's one-time key. The same form sent twice
 * (a double tap, a retry) names the same row, so the second write is a 409. 36 hex characters: the
 * longest row ID Appwrite takes. The Trip is in the hash, so a key can never reach another Trip's row.
 */
const paymentIdOf = (tripId: string, requestKey: string) =>
  createHash("sha256").update(`${tripId}|${requestKey}`).digest("hex").slice(0, 36);

const isConflict = (error: unknown) => (error as { code?: number }).code === 409;

/**
 * SUC-56 M5 (PM, 5 Dec 2026): no payment recorded by hand once the Settlement has started. Its
 * transfers are paid and marked received instead, and nothing links a hand-recorded payment to one,
 * so the same bank transfer could count twice. The same rule as Slips (acceptsSlips, SUC-56 M4).
 */
const settling = () => new InvalidInputError("recordPayment", [{ path: "amount", code: "settling" }]);

/**
 * S08 record: the Trip creator or Money holder records a payment they received (cash, a transfer
 * whose Slip never came, a name-only Member). Confirmed at once, as money into the Pool wallet, with
 * who recorded it. Less than owed leaves the Member part paid; more stays in their Balance.
 *
 * `requestKey` (SUC-56 M5): the form's one-time key. Sent again, the payment it saved comes back and
 * nothing is written twice; with another Member, Collection or amount, it is refused; while the first
 * send is still writing, the second fails (nothing is written twice) and a retry gets the answer. Without a key
 * (a form opened before it had one) each send is a new payment, as before.
 */
export const recordPayment = defineMutation({
  name: "recordPayment",
  input: z.object({
    tripId: rowId,
    collectionId: rowId,
    memberId: rowId,
    amount: bahtAmount,
    receivedDate,
    method: choice(["transfer", "cash"]),
    note: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((note) => note || null),
    requestKey: z.uuid().optional(),
  }),
  authorize: async (ctx, input) => {
    if (!(await creatorOrMoneyHolderOfOpenTrip(ctx, input.tripId))) return false;
    // While a new Money holder is asked, nobody knows whose account the money is in (security, SUC-9).
    if ((await poolWalletRoles(ctx.db, input.tripId)).pendingHolderId !== null) return false;
    if (!(await getCollectionRow(ctx.db, input.tripId, input.collectionId))) return false;
    const members = await listMemberRows(ctx.db, input.tripId);
    if (!members.some((m) => m.$id === input.memberId)) return false;
    // Only someone who may record learns why: the Settlement has started.
    if (!(await acceptsSlips(ctx.db, input.tripId))) throw settling();
    return true;
  },
  run: async (ctx, input): Promise<{ paymentId: string }> => {
    const { db } = ctx;
    // Re-read just before writing: since authorize, the Trip creator may have asked a new Money holder,
    // the actor may have stopped being Money holder, or the Trip may have closed.
    const [me, managerId, { pendingHolderId }] = await Promise.all([
      actorMemberRow(ctx, input.tripId),
      creatorOrMoneyHolderOfOpenTrip(ctx, input.tripId),
      poolWalletRoles(db, input.tripId),
    ]);
    if (!me || managerId === null || pendingHolderId !== null) throw new ForbiddenError("recordPayment");
    if (!(await acceptsSlips(db, input.tripId))) throw settling();
    const paymentId = input.requestKey ? paymentIdOf(input.tripId, input.requestKey) : ID.unique();
    const { $id: transactionId } = await db.createTransaction();
    try {
      await db.createRow({
        databaseId: DATABASE_ID,
        tableId: TABLES.payments,
        rowId: paymentId,
        data: {
          tripId: input.tripId,
          collectionId: input.collectionId,
          memberId: input.memberId,
          amountSatang: input.amount,
          status: "confirmed",
          via: "manual",
          method: input.method,
          receivedDate: input.receivedDate,
          note: input.note,
          recordedByMemberId: me.$id,
          confirmedAt: new Date().toISOString(),
        },
        transactionId,
      });
      await addChange(
        db,
        {
          tripId: input.tripId,
          memberId: me.$id,
          action: "payment_recorded",
          targetId: paymentId,
          fields: [
            { field: "amountSatang", after: input.amount, memberId: input.memberId },
            { field: "method", after: input.method },
            { field: "receivedDate", after: input.receivedDate },
            ...(input.note ? [{ field: "note", after: input.note }] : []),
          ],
        },
        transactionId,
      );
      await db.updateTransaction({ transactionId, commit: true });
    } catch (error) {
      await db.updateTransaction({ transactionId, rollback: true }).catch(() => undefined);
      if (!input.requestKey || !isConflict(error)) throw error;
      // The same form, sent again: the same answer, if it is the same payment.
      const saved = await getPaymentRow(db, paymentId);
      // Still being written by the first send: an error now, and a retry (same key) gets the answer.
      if (!saved) throw error;
      const isSame =
        saved.tripId === input.tripId && saved.collectionId === input.collectionId && saved.memberId === input.memberId && saved.amountSatang === input.amount;
      if (!isSame) throw new ForbiddenError("recordPayment");
    }
    return { paymentId };
  },
});

async function getPaymentRow(db: Ctx["db"], paymentId: string): Promise<PaymentRow | null> {
  try {
    return await db.getRow<PaymentRow>({ databaseId: DATABASE_ID, tableId: TABLES.payments, rowId: paymentId });
  } catch (error) {
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}
