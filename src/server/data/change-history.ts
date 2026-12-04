import "server-only";
import { ID } from "node-appwrite";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";

/**
 * The change history (design S08 record): who changed which Collection or payment. One row per change,
 * written in the same transaction as the change. When: the row's $createdAt. Nothing reads it yet.
 */

export type ChangeAction = "collection_created" | "collection_updated" | "collection_deleted" | "payment_recorded";

export async function addChange(
  db: MutationContext["db"],
  change: { tripId: string; memberId: string; action: ChangeAction; targetId: string },
  transactionId: string,
): Promise<void> {
  await db.createRow({ databaseId: DATABASE_ID, tableId: TABLES.changeHistory, rowId: ID.unique(), data: change, transactionId });
}
