import "server-only";
import { ID, Query, type Models } from "node-appwrite";
import { lineGroupId } from "./group-links";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";

/**
 * The bot's "this group isn't linked to a Trip" notice (SUC-18): at most once per group per 24 hours,
 * so the bot isn't noisy in a group that never links. Bot bookkeeping, not a change a person makes, so
 * not a mutation: only the webhook calls it. The group ID is stored and never logged.
 */

type Db = MutationContext["db"];
type NoticeRow = Models.Row & { groupId: string; sentAt: string };

export const UNLINKED_NOTICE_HOURS = 24;

const isConflict = (error: unknown) => {
  const code = (error as { code?: number }).code;
  return code === 409 || code === 404;
};

/**
 * True when the bot may send the notice to this group now, and records that it did. The row is written
 * before the reply: of two messages at once, the unique index lets only one create it (and only one
 * delete an expired one), so the group never hears it twice.
 */
export async function claimUnlinkedNotice(db: Db, groupId: string, now: Date = new Date()): Promise<boolean> {
  if (!lineGroupId.safeParse(groupId).success) return false;
  const { rows } = await db.listRows<NoticeRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.unlinkedNotices,
    queries: [Query.equal("groupId", groupId), Query.limit(1)],
    total: false,
  });
  const previous = rows[0];
  try {
    if (previous) {
      if (now.getTime() - new Date(previous.sentAt).getTime() < UNLINKED_NOTICE_HOURS * 3_600_000) return false;
      await db.deleteRow({ databaseId: DATABASE_ID, tableId: TABLES.unlinkedNotices, rowId: previous.$id });
    }
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.unlinkedNotices,
      rowId: ID.unique(),
      data: { groupId, sentAt: now.toISOString() },
    });
    return true;
  } catch (error) {
    // Another message for this group got there first.
    if (isConflict(error)) return false;
    throw error;
  }
}
