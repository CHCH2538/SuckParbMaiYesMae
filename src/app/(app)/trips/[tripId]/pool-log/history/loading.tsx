import { ChangeHistorySkeleton } from "@/app/(app)/_components/screen-skeletons";

// S12 Change history, while it loads.
export default function ChangeHistoryLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <ChangeHistorySkeleton />
    </main>
  );
}
