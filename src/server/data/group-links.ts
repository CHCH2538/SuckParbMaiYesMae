import "server-only";
import { randomInt } from "node:crypto";
import { ID, Query, type Models } from "node-appwrite";
import { z } from "zod";
import { defineMutation, type MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";
import { acceptsChanges, creatorOfOpenTrip, getTripRecord, rowId, type TripRecord } from "./trips";

/**
 * Group links (SUC-16): the LINE group chat a Trip is linked to. The Trip creator gets a one-time
 * code in the app and types it in the group; the bot links that group to the Trip. One row per Trip,
 * and the unique indexes keep it one group chat per Trip and one Trip per group chat.
 *
 * The code only picks the Trip. What protects the link is the check that the sender is the Trip
 * creator, so a guessed code does nothing. Group IDs are never logged and never reach the browser.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type GroupLinkRow = Models.Row & {
  tripId: string;
  groupId: string | null;
  code: string | null;
  codeExpiresAt: string | null;
};

export const LINK_CODE_MINUTES = 10;
export const linkCode = z.string().regex(/^\d{6}$/);
/** A LINE group ID: "C" and 32 hex characters. */
export const lineGroupId = z.string().regex(/^C[0-9a-f]{32}$/);

const newLinkCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
const isConflict = (error: unknown) => (error as { code?: number }).code === 409;
const isLive = (row: GroupLinkRow) =>
  row.code !== null && row.codeExpiresAt !== null && Date.parse(row.codeExpiresAt) > Date.now();

async function findRow(db: Ctx["db"], column: "tripId" | "groupId" | "code", value: string): Promise<GroupLinkRow | null> {
  const { rows } = await db.listRows<GroupLinkRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.groupLinks,
    queries: [Query.equal(column, value), Query.limit(1)],
    total: false,
  });
  const row = rows[0];
  return row && row[column] === value ? row : null;
}

// ---------------------------------------------------------------- reads

/** The app's "ผูกกลุ่ม LINE" panel. Null unless the actor is the Trip creator of an open Trip. */
export type GroupLinkView = { isLinked: boolean; code: { code: string; expiresAt: string } | null };

export async function getGroupLinkFor(ctx: Ctx, tripId: string): Promise<GroupLinkView | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  if (!(await creatorOfOpenTrip(ctx, tripId))) return null;
  const row = await findRow(ctx.db, "tripId", tripId);
  if (!row) return { isLinked: false, code: null };
  return {
    isLinked: row.groupId !== null,
    code: isLive(row) ? { code: row.code!, expiresAt: new Date(row.codeExpiresAt!).toISOString() } : null,
  };
}

/** The open Trip a live (unused, unexpired) code points to, and when the code expires. */
export async function findTripByLinkCode(db: Ctx["db"], code: string): Promise<{ trip: TripRecord; expiresAt: Date } | null> {
  if (!linkCode.safeParse(code).success) return null;
  const row = await findRow(db, "code", code);
  if (!row || !isLive(row)) return null;
  const trip = await getTripRecord(db, row.tripId);
  return trip && acceptsChanges(trip) ? { trip, expiresAt: new Date(row.codeExpiresAt!) } : null;
}

/** The Trip a LINE group chat is linked to, or null. */
export async function findLinkedTrip(db: Ctx["db"], groupId: string): Promise<TripRecord | null> {
  if (!lineGroupId.safeParse(groupId).success) return null;
  const row = await findRow(db, "groupId", groupId);
  return row ? getTripRecord(db, row.tripId) : null;
}

/** The LINE group ID a Trip is linked to, for the bot's pushes only. Never send it to the browser. */
export async function findGroupIdForTrip(db: Ctx["db"], tripId: string): Promise<string | null> {
  return (await findRow(db, "tripId", tripId))?.groupId ?? null;
}

// ---------------------------------------------------------------- mutations

const tripInput = z.object({ tripId: rowId });

/** A new one-time code for the Trip; any older code stops working. Trip creator only, open Trips only. */
export const createGroupLinkCode = defineMutation({
  name: "createGroupLinkCode",
  input: tripInput,
  authorize: async (ctx, input) => (await creatorOfOpenTrip(ctx, input.tripId)) !== null,
  run: async ({ db }, { tripId }): Promise<{ code: string; expiresAt: string }> => {
    const expiresAt = new Date(Date.now() + LINK_CODE_MINUTES * 60_000).toISOString();
    // A 409 is a code another Trip holds right now, or a row made at the same moment: try again.
    for (let attempt = 0; attempt < 5; attempt++) {
      const data = { code: newLinkCode(), codeExpiresAt: expiresAt };
      const row = await findRow(db, "tripId", tripId);
      try {
        if (row) await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.groupLinks, rowId: row.$id, data });
        else {
          await db.createRow({
            databaseId: DATABASE_ID,
            tableId: TABLES.groupLinks,
            rowId: ID.unique(),
            data: { tripId, groupId: null, ...data },
          });
        }
        return { code: data.code, expiresAt };
      } catch (error) {
        if (!isConflict(error)) throw error;
      }
    }
    throw new Error("createGroupLinkCode: no free code");
  },
});

/** The Trip creator unlinks the Trip's group chat. Their next code can link it to any group. */
export const unlinkGroup = defineMutation({
  name: "unlinkGroup",
  input: tripInput,
  authorize: async (ctx, input) => (await creatorOfOpenTrip(ctx, input.tripId)) !== null,
  run: async ({ db }, { tripId }) => {
    const row = await findRow(db, "tripId", tripId);
    if (row?.groupId) await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.groupLinks, rowId: row.$id, data: { groupId: null } });
  },
});

export type LinkGroupResult = { status: "linked"; trip: TripRecord } | { status: "taken"; tripName: string };

/**
 * The bot saw a code in a group chat. Only the Trip creator of the open Trip the live code points to
 * may link. The code is used up on success, so a replayed event is refused and changes nothing. A
 * group already linked to another Trip is refused as "taken", and the code stays usable elsewhere.
 * Linking the Trip again from another group moves the link there.
 */
export const linkGroup = defineMutation({
  name: "linkGroup",
  input: z.object({ code: linkCode, groupId: lineGroupId }),
  authorize: async (ctx, input) => {
    if (!ctx.actor) return false;
    const found = await findTripByLinkCode(ctx.db, input.code);
    return found !== null && found.trip.creatorUserId === ctx.actor.userId;
  },
  run: async ({ db }, { code, groupId }): Promise<LinkGroupResult> => {
    const row = (await findRow(db, "code", code))!;
    const taken = async (): Promise<LinkGroupResult | null> => {
      const linked = await findRow(db, "groupId", groupId);
      if (!linked || linked.tripId === row.tripId) return null;
      return { status: "taken", tripName: (await getTripRecord(db, linked.tripId))?.name ?? "" };
    };
    const refused = await taken();
    if (refused) return refused;
    try {
      await db.updateRow({
        databaseId: DATABASE_ID,
        tableId: TABLES.groupLinks,
        rowId: row.$id,
        data: { groupId, code: null, codeExpiresAt: null },
      });
    } catch (error) {
      // Another Trip linked this group at the same moment (unique groupId).
      if (isConflict(error)) return (await taken()) ?? { status: "taken", tripName: "" };
      throw error;
    }
    return { status: "linked", trip: (await getTripRecord(db, row.tripId))! };
  },
});
