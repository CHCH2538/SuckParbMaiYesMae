import { InviteSkeleton } from "@/app/(app)/_components/screen-skeletons";

// S04 Invite, while the Invite link loads.
export default function InviteLoading() {
  return (
    <main className="flex flex-1 flex-col pb-8">
      <InviteSkeleton />
    </main>
  );
}
