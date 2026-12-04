import Link from "next/link";
import { Trash2 } from "lucide-react";
import { ResultState, buttonVariants } from "@/components/tp";
import { getStrings } from "@/strings";

/**
 * What a Member sees on an old link to a Trip its creator deleted: the whole screen, calm, with the
 * way back to My Trips. No Trip name: the Trip is gone, and the link may reach someone who never saw it.
 */
export function TripDeletedScreen() {
  const t = getStrings().tripLifecycle.deleted;
  return (
    <main className="flex flex-1 flex-col pb-8">
      <ResultState
        as="h1"
        icon={Trash2}
        title={t.title}
        body={t.body}
        className="flex-1"
        action={
          <Link href="/" className={buttonVariants({ block: true })}>
            {t.action}
          </Link>
        }
      />
    </main>
  );
}
