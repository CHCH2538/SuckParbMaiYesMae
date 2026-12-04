import "server-only";
import { ID, Query, type Models, type TablesDB } from "node-appwrite";
import { DATABASE_ID, TABLES } from "../data/schema";
import type { CreateTripInput, TripLook } from "./input";

/** The TablesDB calls the Trip records use (a fake in tests). */
export type TripsDb = Pick<
  TablesDB,
  "createTransaction" | "updateTransaction" | "createRow" | "listRows" | "getRow" | "updateRow"
>;

export type TripRecord = {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  look: TripLook;
  creatorUserId: string;
  closedAt: string | null;
};

type TripRow = Models.Row & {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  code: string;
  themeId: string | null;
  mixHue: number | null;
  mixTone: "sod" | "pastel" | "khem" | null;
  sticker: string;
  creatorUserId: string;
  closedAt: string | null;
};

type MemberRow = Models.Row & { tripId: string; userId: string | null; name: string };

function lookColumns(look: TripLook) {
  return {
    code: look.code,
    themeId: look.theme.kind === "preset" ? look.theme.id : null,
    mixHue: look.theme.kind === "mix" ? look.theme.hue : null,
    mixTone: look.theme.kind === "mix" ? look.theme.tone : null,
    sticker: look.sticker,
  };
}

function toTrip(row: TripRow): TripRecord {
  const theme: TripLook["theme"] =
    row.mixHue !== null && row.mixTone !== null
      ? { kind: "mix", hue: row.mixHue, tone: row.mixTone }
      : { kind: "preset", id: row.themeId ?? "tomato" };
  return {
    id: row.$id,
    name: row.name,
    destination: row.destination,
    startDate: row.startDate,
    endDate: row.endDate,
    look: { code: row.code, theme, sticker: row.sticker },
    creatorUserId: row.creatorUserId,
    closedAt: row.closedAt,
  };
}

/**
 * Creates the Trip, its creator as the first Member, and its one Pool wallet with the creator as
 * Money holder, in one transaction: all three rows exist, or none do.
 */
export async function createTripRecords(
  db: TripsDb,
  creator: { userId: string; name: string },
  input: CreateTripInput,
): Promise<{ tripId: string }> {
  const tripId = ID.unique();
  const memberId = ID.unique();
  const { $id: transactionId } = await db.createTransaction();
  try {
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.trips,
      rowId: tripId,
      data: { ...input.details, ...lookColumns(input.look), creatorUserId: creator.userId, closedAt: null },
      transactionId,
    });
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.members,
      rowId: memberId,
      data: { tripId, userId: creator.userId, name: creator.name.slice(0, 80) },
      transactionId,
    });
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.poolWallets,
      rowId: ID.unique(),
      data: { tripId, moneyHolderMemberId: memberId, promptPayId: input.promptPayId },
      transactionId,
    });
    await db.updateTransaction({ transactionId, commit: true });
  } catch (error) {
    await db.updateTransaction({ transactionId, rollback: true }).catch(() => undefined);
    throw error;
  }
  return { tripId };
}

/** The person's Member row in a Trip, or null when they are not a Member of it. */
export async function findMembership(db: TripsDb, tripId: string, userId: string) {
  const { rows } = await db.listRows<MemberRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.members,
    queries: [Query.equal("tripId", tripId), Query.equal("userId", userId), Query.limit(1)],
    total: false,
  });
  return rows[0] ? { memberId: rows[0].$id } : null;
}

export async function getTripRecord(db: TripsDb, tripId: string): Promise<TripRecord | null> {
  try {
    return toTrip(await db.getRow<TripRow>({ databaseId: DATABASE_ID, tableId: TABLES.trips, rowId: tripId }));
  } catch (error) {
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}

/** Every Trip the person is a Member of, with each Trip's Member count. At most 100 Trips. */
export async function listTripsOfUser(
  db: TripsDb,
  userId: string,
): Promise<Array<TripRecord & { memberCount: number }>> {
  const { rows: memberships } = await db.listRows<MemberRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.members,
    queries: [Query.equal("userId", userId), Query.select(["tripId"]), Query.limit(100)],
    total: false,
  });
  const tripIds = [...new Set(memberships.map((m) => m.tripId))];
  if (tripIds.length === 0) return [];

  const [{ rows: trips }, { rows: members }] = await Promise.all([
    db.listRows<TripRow>({
      databaseId: DATABASE_ID,
      tableId: TABLES.trips,
      queries: [Query.equal("$id", tripIds), Query.limit(tripIds.length)],
      total: false,
    }),
    db.listRows<MemberRow>({
      databaseId: DATABASE_ID,
      tableId: TABLES.members,
      queries: [Query.equal("tripId", tripIds), Query.select(["tripId"]), Query.limit(5000)],
      total: false,
    }),
  ]);
  const counts = new Map<string, number>();
  for (const m of members) counts.set(m.tripId, (counts.get(m.tripId) ?? 0) + 1);
  return trips.map((row) => ({ ...toTrip(row), memberCount: counts.get(row.$id) ?? 0 }));
}

export async function updateTripLookRecord(db: TripsDb, tripId: string, look: TripLook): Promise<void> {
  await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.trips, rowId: tripId, data: lookColumns(look) });
}
