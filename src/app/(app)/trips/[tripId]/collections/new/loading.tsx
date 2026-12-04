import { NewCollectionSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S07 New Collection, while the form loads.
export default function NewCollectionLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <NewCollectionSkeleton />
    </main>
  );
}
