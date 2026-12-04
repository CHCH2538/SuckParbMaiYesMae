import Link from "next/link";
import { formatThaiDateRange } from "@/domain/thai-date";
import type { TripGroup } from "@/domain/trip-phase";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { listTripsFor, type TripCard } from "@/server/data/trips";
import { getStrings } from "@/strings";
import { signOut } from "./actions";

const GROUP_ORDER: TripGroup[] = ["current", "upcoming", "closed"];

// S02 All trips. Plain markup for now: SUC-34's TripTile replaces the list items when it lands.
export default async function HomePage() {
  const actor = await requireActor("/");
  const strings = getStrings();
  const trips = await listTripsFor(await getDataContext());

  return (
    <main className="flex flex-1 flex-col gap-6 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{strings.home.heading}</h1>
        <p className="text-base">
          {strings.home.greeting} {actor.name}
        </p>
      </header>

      {trips.length === 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{strings.home.empty}</h2>
          <p className="text-base">{strings.home.emptyLead}</p>
        </section>
      ) : (
        GROUP_ORDER.map((group) => {
          const inGroup = trips.filter((t) => t.group === group);
          if (inGroup.length === 0) return null;
          return (
            <section key={group} aria-labelledby={`group-${group}`} className="flex flex-col gap-2">
              <h2 id={`group-${group}`} className="text-xl font-semibold">
                {strings.home.groups[group]}
              </h2>
              <ul className="flex flex-col gap-2">
                {inGroup.map((trip) => (
                  <TripItem key={trip.id} trip={trip} membersLabel={strings.home.members} />
                ))}
              </ul>
            </section>
          );
        })
      )}

      <Link href="/trips/new" className="min-h-11 self-start rounded-full border-2 border-current px-4 py-2 text-base">
        {strings.home.createTrip}
      </Link>

      <form action={signOut}>
        <button type="submit" className="min-h-11 rounded-full border-2 border-current px-4 text-base">
          {strings.home.signOut}
        </button>
      </form>
    </main>
  );
}

function TripItem({ trip, membersLabel }: { trip: TripCard; membersLabel: string }) {
  return (
    <li>
      <Link href={`/trips/${trip.id}`} className="flex items-center gap-3 border-2 border-current p-3">
        <span className="text-2xl font-extrabold">{trip.look.code}</span>
        <span className="flex flex-col">
          <span className="font-semibold">{trip.name}</span>
          <span className="text-sm">
            {formatThaiDateRange(trip.startDate, trip.endDate)} · {trip.memberCount} {membersLabel}
          </span>
        </span>
      </Link>
    </li>
  );
}
