import "server-only";
import { ID, Query, type Models } from "node-appwrite";
import { z } from "zod";
import { findInviteTripId, inviteToken } from "./invites";
import { defineMutation, ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { getMoneyHolderMemberId, moneyHolderLock } from "./pool-wallets";
import { DATABASE_ID, TABLES } from "./schema";
import { countOpenTrips, creatorOfOpenTrip, getTripRecord, isMember, MAX_OPEN_TRIPS, rowId, type TripLook } from "./trips";

/**
 * Members (SUC-9): the Members screen, name-only Members, joining by the invite link (with a claim
 * on a name-only Member), and removing a Member. LINE user IDs never leave this file: views carry
 * flags (isMe, isCreator, isMoneyHolder, isNameOnly) instead.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type MemberRow = Models.Row & { tripId: string; userId: string | null; name: string };

/** Enough for any Trip in v1; a Trip with more Members than this shows the first ones. */
const MEMBER_LIMIT = 200;

async function listMemberRows(db: Ctx["db"], tripId: string): Promise<MemberRow[]> {
  const { rows } = await db.listRows<MemberRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.members,
    queries: [Query.equal("tripId", tripId), Query.limit(MEMBER_LIMIT)],
    total: false,
  });
  return rows;
}

async function getMemberOfTrip(db: Ctx["db"], tripId: string, memberId: string): Promise<MemberRow | null> {
  try {
    const row = await db.getRow<MemberRow>({ databaseId: DATABASE_ID, tableId: TABLES.members, rowId: memberId });
    return row.tripId === tripId ? row : null;
  } catch (error) {
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}

const isConflict = (error: unknown) => (error as { code?: number }).code === 409;

/** How many Members a Trip has, name-only Members included. */
export async function countMembers(db: Ctx["db"], tripId: string): Promise<number> {
  return (await listMemberRows(db, tripId)).length;
}

/** Kept on an object so tests can stand in for the money records that don't exist yet. */
export const moneyRecords: {
  /**
   * True when anything is recorded for the Member: a payment, an expense share or an Advance. Such a
   * Member cannot be removed. Always false today: none of those exist yet. Collections (SUC-10), Pool
   * expenses and Advances must each extend this when they add their tables.
   */
  hasMoneyRecorded(db: Ctx["db"], tripId: string, memberId: string): Promise<boolean>;
} = {
  async hasMoneyRecorded() {
    return false;
  },
};

// ---------------------------------------------------------------- reads

/** One Member as the browser sees them. */
export type MemberView = {
  id: string;
  name: string;
  isMe: boolean;
  isCreator: boolean;
  isMoneyHolder: boolean;
  /** Added by name by the Trip creator; nobody has signed in as them yet. */
  isNameOnly: boolean;
  hasMoneyRecorded: boolean;
};

export type MembersPage = {
  isViewerCreator: boolean;
  /** The first payment into the Pool wallet is confirmed: the Money holder can't change. */
  isMoneyHolderLocked: boolean;
  closed: boolean;
  members: MemberView[];
};

/** S16 Members: everyone in the Trip, for its Members only. Null for anyone else. */
export async function listMembersFor(ctx: Ctx, tripId: string): Promise<MembersPage | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const { db } = ctx;
  const userId = ctx.actor.userId;
  if (!(await isMember(db, tripId, userId))) return null;
  const [trip, rows, holderId, isMoneyHolderLocked] = await Promise.all([
    getTripRecord(db, tripId),
    listMemberRows(db, tripId),
    getMoneyHolderMemberId(db, tripId),
    moneyHolderLock.hasConfirmedPayment(db, tripId),
  ]);
  if (!trip) return null;
  const members = await Promise.all(
    rows.map(async (row) => ({
      id: row.$id,
      name: row.name,
      isMe: row.userId === userId,
      isCreator: row.userId !== null && row.userId === trip.creatorUserId,
      isMoneyHolder: row.$id === holderId,
      isNameOnly: row.userId === null,
      hasMoneyRecorded: await moneyRecords.hasMoneyRecorded(db, tripId, row.$id),
    })),
  );
  return { isViewerCreator: trip.creatorUserId === userId, isMoneyHolderLocked, closed: trip.closedAt !== null, members };
}

/** S05 Join: what an invite link shows the signed-in person. Never the Trip's ID unless they are already in. */
export type JoinPreview =
  | { state: "invalid" }
  | { state: "member"; tripId: string }
  | { state: "closed"; tripName: string }
  | {
      state: "open";
      trip: { name: string; destination: string; startDate: string; endDate: string; look: TripLook };
      inviterName: string | null;
      memberNames: string[];
      /** Name-only Members the person may claim as themselves. */
      unclaimed: Array<{ id: string; name: string }>;
    };

export async function getJoinPreview(ctx: Ctx, token: string): Promise<JoinPreview> {
  if (!ctx.actor) return { state: "invalid" };
  const tripId = await findInviteTripId(ctx.db, token);
  const trip = tripId ? await getTripRecord(ctx.db, tripId) : null;
  if (!tripId || !trip) return { state: "invalid" };
  if (await isMember(ctx.db, tripId, ctx.actor.userId)) return { state: "member", tripId };
  if (trip.closedAt !== null) return { state: "closed", tripName: trip.name };
  const rows = await listMemberRows(ctx.db, tripId);
  return {
    state: "open",
    trip: { name: trip.name, destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate, look: trip.look },
    inviterName: rows.find((r) => r.userId === trip.creatorUserId)?.name ?? null,
    memberNames: rows.map((r) => r.name),
    unclaimed: rows.filter((r) => r.userId === null).map((r) => ({ id: r.$id, name: r.name })),
  };
}

// ---------------------------------------------------------------- mutations

/**
 * Anyone signed in with an active invite link joins the Trip at once, no approval. They either
 * become a new Member or claim a name-only Member (which keeps its records). Joining again is a
 * no-op, so a double tap never makes two Members.
 */
export const joinTrip = defineMutation({
  name: "joinTrip",
  input: z.object({ token: inviteToken, claimMemberId: rowId.optional() }),
  authorize: async (ctx, input) => {
    if (!ctx.actor) return false;
    const tripId = await findInviteTripId(ctx.db, input.token);
    if (!tripId) return false;
    if (await isMember(ctx.db, tripId, ctx.actor.userId)) return true;
    const trip = await getTripRecord(ctx.db, tripId);
    if (!trip || trip.closedAt !== null) return false;
    if (input.claimMemberId === undefined) return true;
    const target = await getMemberOfTrip(ctx.db, tripId, input.claimMemberId);
    return target !== null && target.userId === null;
  },
  run: async ({ actor, db }, input): Promise<{ tripId: string }> => {
    const { userId, name } = actor!;
    const tripId = (await findInviteTripId(db, input.token))!;
    if (await isMember(db, tripId, userId)) return { tripId };
    // The same cap as creating a Trip (SUC-8): at most MAX_OPEN_TRIPS Trips that are not Closed.
    if ((await countOpenTrips(db, userId)) >= MAX_OPEN_TRIPS) {
      throw new InvalidInputError(joinTrip.name, [{ path: "trip", code: "too_many_trips" }]);
    }
    try {
      if (input.claimMemberId !== undefined) {
        // Narrows (doesn't close) the window where two people claim the same name at once.
        const target = await getMemberOfTrip(db, tripId, input.claimMemberId);
        if (!target || target.userId !== null) throw new ForbiddenError(joinTrip.name);
        await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.members, rowId: input.claimMemberId, data: { userId } });
      } else {
        await db.createRow({
          databaseId: DATABASE_ID,
          tableId: TABLES.members,
          rowId: ID.unique(),
          data: { tripId, userId, name: name.slice(0, 80) },
        });
      }
    } catch (error) {
      // The unique (tripId, userId) index: a second tap got there first, and the person is in.
      if (!isConflict(error)) throw error;
    }
    return { tripId };
  },
});

/** The Trip creator adds someone by name only (a child, or someone who won't sign in). */
export const addNameOnlyMember = defineMutation({
  name: "addNameOnlyMember",
  input: z.object({ tripId: rowId, name: z.string().trim().min(1).max(80) }),
  authorize: async (ctx, input) => (await creatorOfOpenTrip(ctx, input.tripId)) !== null,
  run: async ({ db }, input) => {
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.members,
      rowId: ID.unique(),
      data: { tripId: input.tripId, userId: null, name: input.name },
    });
  },
});

/**
 * The Trip creator removes a Member who has nothing recorded. Never the Trip creator themself, never
 * the current Money holder.
 */
export const removeMember = defineMutation({
  name: "removeMember",
  input: z.object({ tripId: rowId, memberId: rowId }),
  authorize: async (ctx, input) => {
    const trip = await creatorOfOpenTrip(ctx, input.tripId);
    if (!trip) return false;
    const member = await getMemberOfTrip(ctx.db, input.tripId, input.memberId);
    if (!member || member.userId === trip.creatorUserId) return false;
    if ((await getMoneyHolderMemberId(ctx.db, input.tripId)) === member.$id) return false;
    return !(await moneyRecords.hasMoneyRecorded(ctx.db, input.tripId, member.$id));
  },
  run: async ({ db }, input) => {
    await db.deleteRow({ databaseId: DATABASE_ID, tableId: TABLES.members, rowId: input.memberId });
  },
});
