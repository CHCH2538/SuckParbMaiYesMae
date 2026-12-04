import type { Metadata } from "next";
import { getDataContext } from "@/server/data";
import { wasTripDeleted } from "@/server/data/trip-lifecycle";
import { getTripFor, tripNameFor } from "@/server/data/trips";
import { ArchivedBanner } from "../_components/archived-banner";
import { TripDeletedScreen } from "../_components/trip-deleted-screen";
import { unarchiveTripAction } from "./settings/actions";

// Every Trip screen's browser tab reads "<Trip name> · ทริปป่วน" (the root layout's template). Only a
// Member gets the name; anyone else keeps the app name, so a shared link never leaks it.
export async function generateMetadata({ params }: LayoutProps<"/trips/[tripId]">): Promise<Metadata> {
  const { tripId } = await params;
  const name = await tripNameFor(await getDataContext(), tripId);
  return name ? { title: name } : {};
}

// SUC-46, for every Trip screen: an Archived Trip shows its read-only banner on top (with "เอาทริป
// กลับมา" for the Trip creator); a deleted Trip's old link shows "this Trip was deleted" instead of
// "not found". Neither says anything to someone who isn't a Member of a live Trip.
export default async function TripLayout({ children, params }: LayoutProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  const ctx = await getDataContext();
  const trip = await getTripFor(ctx, tripId);
  if (!trip) return (await wasTripDeleted(ctx.db, tripId)) ? <TripDeletedScreen /> : children;
  if (!trip.archived) return children;
  return (
    <>
      <ArchivedBanner
        // Edge to edge, like the Trip home hero: the root layout pads 16px.
        className="-mx-4"
        tripId={trip.id}
        isCreator={trip.isCreator}
        {...(trip.isCreator && { unarchiveAction: unarchiveTripAction.bind(null, trip.id) })}
      />
      {children}
    </>
  );
}
