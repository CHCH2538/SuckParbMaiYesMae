import { requireActor } from "@/server/auth/session";
import { MAX_OPEN_TRIPS } from "@/server/data/trips";
import { CreateTripForm } from "./_components/create-trip-form";

// S03 Create trip. The creator becomes the first Member and the Money holder.
export default async function NewTripPage() {
  const actor = await requireActor("/trips/new");
  return (
    <main className="flex flex-1 flex-col">
      <CreateTripForm creatorName={actor.name} maxOpenTrips={MAX_OPEN_TRIPS} />
    </main>
  );
}
