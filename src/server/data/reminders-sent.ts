import "server-only";
import { ID } from "node-appwrite";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";

/**
 * Markers for the Collection reminders (SUC-37): one row per Collection, kind and Bangkok day, written
 * before the push. Bot bookkeeping, not a change a person makes, so not a mutation: only the reminder
 * job (src/server/line/reminders.ts) calls these, and no request reaches them.
 */

type Db = MutationContext["db"];

export type ReminderKind = "3-days" | "1-day";
export type ReminderResult = "sent" | "quota" | "no-group" | "failed" | "type-off";

/** Writes the day's marker. Its row ID, or null when this reminder was already handled (the unique index). */
export async function claimReminder(
  db: Db,
  marker: { tripId: string; collectionId: string; kind: ReminderKind; date: string },
): Promise<string | null> {
  try {
    const row = await db.createRow({ databaseId: DATABASE_ID, tableId: TABLES.remindersSent, rowId: ID.unique(), data: marker });
    return row.$id;
  } catch (error) {
    if ((error as { code?: number }).code === 409) return null;
    throw error;
  }
}

/** Records how the push went. */
export async function markReminder(db: Db, rowId: string, result: ReminderResult): Promise<void> {
  await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.remindersSent, rowId, data: { result } });
}
