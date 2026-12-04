import { TripHomeSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S06 Trip home, while the Trip loads. Every page under the Trip without its own loading.tsx would fall back
// to this one, so each of them has its own.
export default function TripHomeLoading() {
  return (
    <main className="flex flex-1 flex-col">
      <TripHomeSkeleton />
    </main>
  );
}
