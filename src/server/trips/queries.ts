import "server-only";
import { bangkokToday, tripGroup, tripPhase, type TripGroup, type TripPhase } from "@/lib/trip-phase";
import { getActor } from "../auth/session";
import { tablesDb } from "../data/db";
import type { TripLook } from "./input";
import { findMembership, getTripRecord, listTripsOfUser, type TripRecord, type TripsDb } from "./repo";

/**
 * What the browser may see of a Trip. No LINE user IDs: the creator is reduced to `isCreator`
 * for the viewer (security acceptance criterion on SUC-8).
 */
export type TripView = {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  look: TripLook;
  phase: TripPhase;
  group: TripGroup;
  closed: boolean;
  isCreator: boolean;
};

export type TripCard = TripView & { memberCount: number };

function toView(trip: TripRecord, viewerUserId: string, today: string): TripView {
  return {
    id: trip.id,
    name: trip.name,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    look: trip.look,
    phase: tripPhase(trip, today),
    group: tripGroup(trip, today),
    closed: trip.closedAt !== null,
    isCreator: trip.creatorUserId === viewerUserId,
  };
}

/** The viewer's Trips for "my Trips": soonest start first within each group. */
export async function listMyTripsFor(
  db: TripsDb,
  userId: string,
  today: string = bangkokToday(),
): Promise<TripCard[]> {
  const trips = await listTripsOfUser(db, userId);
  return trips
    .map((t) => ({ ...toView(t, userId, today), memberCount: t.memberCount }))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name, "th"));
}

/** A Trip, only if the viewer is one of its Members. Null otherwise (show "not found", never the Trip). */
export async function getTripForMember(
  db: TripsDb,
  tripId: string,
  userId: string,
  today: string = bangkokToday(),
): Promise<TripView | null> {
  if (!(await findMembership(db, tripId, userId))) return null;
  const trip = await getTripRecord(db, tripId);
  return trip ? toView(trip, userId, today) : null;
}

/** "my Trips" for the signed-in person (empty when signed out). */
export async function listMyTrips(): Promise<TripCard[]> {
  const actor = await getActor();
  return actor ? listMyTripsFor(tablesDb(), actor.userId) : [];
}

/** A Trip for the signed-in person, or null when they are signed out or not a Member. */
export async function getTrip(tripId: string): Promise<TripView | null> {
  const actor = await getActor();
  if (!actor || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(tripId)) return null;
  return getTripForMember(tablesDb(), tripId, actor.userId);
}
