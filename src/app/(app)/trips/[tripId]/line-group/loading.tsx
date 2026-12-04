import { LineGroupSkeleton } from "@/app/(app)/_components/screen-skeletons";

// LINE group link, while it loads.
export default function LineGroupLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <LineGroupSkeleton />
    </main>
  );
}
