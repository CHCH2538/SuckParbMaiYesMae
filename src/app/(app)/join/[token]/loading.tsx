import { JoinSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S05 Join, while the invite is checked.
export default function JoinLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <JoinSkeleton />
    </main>
  );
}
