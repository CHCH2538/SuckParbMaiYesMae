import "server-only";
import { ID } from "node-appwrite";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";

/**
 * The change history (design S08 record): who changed which Collection or payment, and how. One row
 * per change, written in the same transaction as the change. When: the row's $createdAt. Payments are
 * create-only in Stage 1, so a payment only ever has payment_recorded or payment_confirmed rows.
 */

export type ChangeAction =
  | "collection_created"
  | "collection_updated"
  | "collection_deleted"
  | "payment_recorded"
  | "payment_confirmed";

/** One field's change. Money is integer satang, dates YYYY-MM-DD; memberId when it is one Member's value. */
export type FieldChange = { field: string; before?: string | number | null; after?: string | number | null; memberId?: string };

/** The `fields` column's size (about 50 Members' own amounts). */
const FIELDS_MAX = 4000;

export async function addChange(
  db: MutationContext["db"],
  change: { tripId: string; memberId: string; action: ChangeAction; targetId: string; fields?: FieldChange[]; reason?: string },
  transactionId: string,
): Promise<void> {
  const { fields = [], reason, ...rest } = change;
  let kept = fields;
  let json = JSON.stringify(kept);
  // A Collection with many Members' own amounts: keep what fits and say the rest was cut.
  while (json.length > FIELDS_MAX && kept.length > 0) {
    kept = kept.slice(0, -1);
    json = JSON.stringify([...kept, { field: "truncated" }]);
  }
  await db.createRow({
    databaseId: DATABASE_ID,
    tableId: TABLES.changeHistory,
    rowId: ID.unique(),
    data: { ...rest, fields: fields.length > 0 ? json : null, reason: reason ?? null },
    transactionId,
  });
}
