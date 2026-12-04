import { CollectionSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S08 Collection, while it loads.
export default function CollectionLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <CollectionSkeleton />
    </main>
  );
}
