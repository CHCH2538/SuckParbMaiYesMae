import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { bangkokToday, tripPhaseInfo } from "@/domain/trip-phase";
import { addChange } from "./change-history";
import { writerMemberRow } from "./collections";
import { defineMutation, ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { inTransaction } from "./pool-expenses";
import { DATABASE_ID, TABLES } from "./schema";
import { isTryAgain, readSettlement } from "./settlement";
import { creatorOfOpenTrip, rowId } from "./trips";

/**
 * Close a Trip (SUC-28): its final state. Every Member can still open it; nothing about its money,
 * Members, Collections or Itinerary changes again, in the app or through the bot (every write gate is
 * `acceptsChanges`, which refuses a Closed Trip). Unlike Archived (SUC-46), it can't be undone.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;

/** The Trip creator's Member row, of a Trip that takes changes, in its Settling phase. Null otherwise. */
async function closerOf(ctx: Ctx, tripId: string) {
  const [trip, me] = await Promise.all([creatorOfOpenTrip(ctx, tripId), writerMemberRow(ctx, tripId)]);
  if (!trip || !me || tripPhaseInfo(trip, bangkokToday()).phase !== "settling") return null;
  return me;
}

/** A Trip closes once: its Change history row has a fixed ID, so a second close at the same time collides. */
const closedRowId = (tripId: string) => createHash("sha256").update(`${tripId}|closed`).digest("hex").slice(0, 24);

const refused = (path: string, code: string) => new InvalidInputError(closeTrip.name, [{ path, code }]);

/**
 * The Trip creator closes the Trip. `version` is the Settlement as the sheet saw it (getSettlementFor):
 * `changed` if a transfer was received or worked out again since. With transfers still open (judged on
 * the transfers read here, never the form), it needs `confirmUnsettled` "1"; the close and its Change
 * history row, with how many were open, are written in one transaction.
 */
export const closeTrip = defineMutation({
  name: "closeTrip",
  input: z.object({
    tripId: rowId,
    version: z.string().regex(/^[0-9a-f]{16}$/),
    confirmUnsettled: z.string().max(8).optional(),
  }),
  authorize: async (ctx, input) => (await closerOf(ctx, input.tripId)) !== null,
  run: async (ctx, input): Promise<{ openTransfers: number }> => {
    const { db } = ctx;
    // Again just before writing: the Trip may have been archived or closed since authorize.
    const me = await closerOf(ctx, input.tripId);
    if (!me) throw new ForbiddenError(closeTrip.name);
    const state = await readSettlement(db, input.tripId);
    if (isTryAgain(state)) throw refused("settlement", "try_again");
    if (!state) throw new ForbiddenError(closeTrip.name);
    if (state.version !== input.version) throw refused("version", "changed");
    const openTransfers = state.remaining.length;
    if (openTransfers > 0 && input.confirmUnsettled !== "1") throw refused("confirmUnsettled", "required");

    try {
      await inTransaction(db, async (transactionId) => {
        await addChange(
          db,
          {
            rowId: closedRowId(input.tripId),
            tripId: input.tripId,
            memberId: me.$id,
            memberName: me.name,
            action: "trip_closed",
            targetId: input.tripId,
            fields: [{ field: "openTransfers", after: openTransfers }],
          },
          transactionId,
        );
        await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.trips, rowId: input.tripId, data: { closedAt: new Date().toISOString() }, transactionId });
      });
    } catch (error) {
      // Closed at the same time by another tap: it is closed once, and this one was not the close.
      if ((error as { code?: number }).code === 409) throw new ForbiddenError(closeTrip.name);
      throw error;
    }
    return { openTransfers };
  },
});
