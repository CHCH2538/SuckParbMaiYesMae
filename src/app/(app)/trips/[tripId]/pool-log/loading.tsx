import { PoolLogSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S12 Pool log, while its entries load.
export default function PoolLogLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <PoolLogSkeleton />
    </main>
  );
}
