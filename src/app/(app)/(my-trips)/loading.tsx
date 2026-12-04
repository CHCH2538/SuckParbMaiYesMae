import { MyTripsSkeleton } from "./_components/my-trips-skeleton";

// S02 All trips, while the Trips load.
export default function MyTripsLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <MyTripsSkeleton />
    </main>
  );
}
