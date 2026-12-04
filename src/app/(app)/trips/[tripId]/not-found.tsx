import { Lock } from "lucide-react";
import { getStrings } from "@/strings";
import { NotFoundScreen } from "@/app/_components/not-found-screen";

// S19 inside a Trip: notFound() from any Trip page (a non-Member, a deleted Trip or Collection, a bad
// id). The server doesn't say which, so the copy covers both and points a non-Member to an Invite link.
export default function TripNotFound() {
  const t = getStrings().errors.tripNotFound;
  return <NotFoundScreen icon={Lock} title={t.title} body={t.body} />;
}
