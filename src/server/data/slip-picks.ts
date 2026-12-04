import "server-only";
import { ID, Query, type Models } from "node-appwrite";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";
import type { SlipImages } from "./slip-images";
import { DRAFT_TTL_MS } from "./slips";

/**
 * A Slip image sent to the bot while the sender owes more than one open Collection (SUC-17), waiting
 * for them to tap which one it pays. Not a Slip: nothing is checked or counted until the tap sends it
 * through receiveSlip. The cleaned image waits in the private `slips` bucket under the pick's ID, and
 * the bot's buttons carry only that ID. Lives 24 hours, like a Slip draft. Bot bookkeeping, not a
 * mutation: only the webhook calls it, after it has placed the sender as the Member.
 */

type Db = MutationContext["db"];
export type SlipPickRow = Models.Row & { tripId: string; memberId: string };

const isExpired = (pick: SlipPickRow, now: Date) => now.getTime() - Date.parse(pick.$createdAt) >= DRAFT_TTL_MS;
const isNotFound = (error: unknown) => (error as { code?: number }).code === 404;

/** Deletes a pick and its image; one already gone is fine. */
export async function dropSlipPick(db: Db, images: SlipImages, pickId: string): Promise<void> {
  await images.remove(pickId);
  await db.deleteRow({ databaseId: DATABASE_ID, tableId: TABLES.slipPicks, rowId: pickId }).catch((error: unknown) => {
    if (!isNotFound(error)) throw error;
  });
}

/** The pick, or null when there is none or it expired. */
export async function getSlipPick(db: Db, pickId: string, now: Date = new Date()): Promise<SlipPickRow | null> {
  try {
    const pick = await db.getRow<SlipPickRow>({ databaseId: DATABASE_ID, tableId: TABLES.slipPicks, rowId: pickId });
    return isExpired(pick, now) ? null : pick;
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/** The Member's waiting pick, or null. An expired one is deleted here, so it never blocks a new one. */
export async function findSlipPick(db: Db, images: SlipImages, memberId: string, now: Date = new Date()): Promise<SlipPickRow | null> {
  const { rows } = await db.listRows<SlipPickRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.slipPicks,
    queries: [Query.equal("memberId", memberId), Query.limit(1)],
    total: false,
  });
  const pick = rows[0];
  if (!pick) return null;
  if (!isExpired(pick, now)) return pick;
  await dropSlipPick(db, images, pick.$id);
  return null;
}

/**
 * Keeps the image for the Member until they pick. Null when they already have a pick waiting (the
 * unique index decides between two images at once): the caller asks about that one again.
 */
export async function createSlipPick(
  db: Db,
  images: SlipImages,
  input: { tripId: string; memberId: string; jpeg: Uint8Array },
): Promise<SlipPickRow | null> {
  const pickId = ID.unique();
  await images.put(pickId, input.jpeg);
  try {
    return await db.createRow<SlipPickRow>({
      databaseId: DATABASE_ID,
      tableId: TABLES.slipPicks,
      rowId: pickId,
      data: { tripId: input.tripId, memberId: input.memberId },
    });
  } catch (error) {
    await images.remove(pickId).catch(() => undefined);
    if ((error as { code?: number }).code === 409) return null;
    throw error;
  }
}

/**
 * Takes a pick the caller has checked is the tapping Member's: its image, and the pick is gone. Null
 * when another tap took it first (deleting the row decides) or the image is gone.
 */
export async function takeSlipPick(db: Db, images: SlipImages, pick: SlipPickRow): Promise<Uint8Array | null> {
  try {
    await db.deleteRow({ databaseId: DATABASE_ID, tableId: TABLES.slipPicks, rowId: pick.$id });
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  const jpeg = await images.get(pick.$id);
  await images.remove(pick.$id);
  return jpeg;
}

/** The daily cleanup, beside the Slip drafts': picks older than 24 hours go, with their images. */
export async function deleteExpiredSlipPicks(db: Db, images: SlipImages, now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - DRAFT_TTL_MS).toISOString();
  const { rows } = await db.listRows<SlipPickRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.slipPicks,
    queries: [Query.lessThan("$createdAt", cutoff), Query.select(["$id"]), Query.limit(500)],
    total: false,
  });
  for (const pick of rows) await dropSlipPick(db, images, pick.$id);
  return rows.length;
}
