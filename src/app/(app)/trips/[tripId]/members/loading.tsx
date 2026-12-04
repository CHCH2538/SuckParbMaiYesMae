import { MembersSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S16 Members, while the list loads.
export default function MembersLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <MembersSkeleton />
    </main>
  );
}
