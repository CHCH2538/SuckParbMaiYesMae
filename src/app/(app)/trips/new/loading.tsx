import { NewTripSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S03 Create trip, while the form loads.
export default function NewTripLoading() {
  return (
    <main className="flex flex-1 flex-col">
      <NewTripSkeleton />
    </main>
  );
}
