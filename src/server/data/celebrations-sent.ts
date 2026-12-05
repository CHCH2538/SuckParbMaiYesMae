import "server-only";
import { Query, type Models } from "node-appwrite";
import { isVoidedPayment } from "@/domain/payments";
import { actorMemberRow } from "./collections";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";
import { acceptsChanges, getTripRecord, rowId } from "./trips";

/**
 * Markers for the celebration cards (SUC-45): one row per card, written before the push. Bot
 * bookkeeping, not a change a person makes, so not a mutation: only the celebration trigger
 * (src/server/line/celebrations.ts) writes them, and no request reaches the writes.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type Db = Ctx["db"];

export type CelebrationKind = "collection" | "all";
export type CelebrationResult = "sent" | "quota" | "no-group" | "failed" | "type-off";
type PaymentRow = Models.Row & { tripId: string; recordedByMemberId: string | null; voidedAt?: string | null };
type CelebrationRow = Models.Row & {
  tripId: string;
  collectionId: string | null;
  kind: CelebrationKind;
  paymentId: string;
  result: CelebrationResult | null;
};

/** Fixed per card, so the database refuses a second one. */
const markerId = (kind: CelebrationKind, tripId: string, collectionId: string) =>
  kind === "all" ? `${tripId}-all-paid` : `${collectionId}-paid`;

/** Writes the card's marker. Its row ID, or null when this card was already claimed. */
export async function claimCelebration(
  db: Db,
  marker: { kind: CelebrationKind; tripId: string; collectionId: string; paymentId: string },
): Promise<string | null> {
  const id = markerId(marker.kind, marker.tripId, marker.collectionId);
  const data = { ...marker, collectionId: marker.kind === "all" ? null : marker.collectionId };
  try {
    await db.createRow({ databaseId: DATABASE_ID, tableId: TABLES.celebrationsSent, rowId: id, data });
    return id;
  } catch (error) {
    if ((error as { code?: number }).code === 409) return null;
    throw error;
  }
}

/** Records how the push went. */
export async function markCelebration(db: Db, rowId: string, result: CelebrationResult): Promise<void> {
  await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.celebrationsSent, rowId, data: { result } });
}

async function getPaymentRow(db: Db, paymentId: string): Promise<PaymentRow | null> {
  try {
    return await db.getRow<PaymentRow>({ databaseId: DATABASE_ID, tableId: TABLES.payments, rowId: paymentId });
  } catch (error) {
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}

/** What failed to reach the group, so the person who confirmed can share it themselves. */
export type CelebrationToShare = { kind: "collection"; collectionId: string } | { kind: "all" };

/**
 * The celebration a confirmation earned that wasn't pushed (no linked group, the month's quota, or LINE
 * refused it), for the "แชร์ในกลุ่ม" button on its confirmation screen. Only for the Member who made
 * that confirmation, in an open Trip; null otherwise, and while the push is still under way.
 */
export async function findCelebrationToShareFor(ctx: Ctx, tripId: string, paymentId: string): Promise<CelebrationToShare | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success || !rowId.safeParse(paymentId).success) return null;
  const [trip, me, payment] = await Promise.all([getTripRecord(ctx.db, tripId), actorMemberRow(ctx, tripId), getPaymentRow(ctx.db, paymentId)]);
  if (!trip || !acceptsChanges(trip) || !me || !payment || payment.tripId !== tripId || payment.recordedByMemberId !== me.$id) return null;
  // SUC-56 M5: a voided payment earned nothing to celebrate.
  if (isVoidedPayment(payment)) return null;
  const { rows } = await ctx.db.listRows<CelebrationRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.celebrationsSent,
    queries: [Query.equal("paymentId", paymentId), Query.limit(2)],
    total: false,
  });
  const unsent = rows.filter((r) => r.tripId === tripId && r.result !== null && r.result !== "sent");
  // The all-paid card replaces the Collection's own.
  const row = unsent.find((r) => r.kind === "all") ?? unsent.find((r) => r.kind === "collection" && r.collectionId);
  if (!row) return null;
  return row.kind === "all" ? { kind: "all" } : { kind: "collection", collectionId: row.collectionId! };
}
