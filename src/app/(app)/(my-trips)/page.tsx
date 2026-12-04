import Link from "next/link";
import { Plus } from "lucide-react";
import { AddTripTile, Button, buttonVariants, Icon, Sticker, TopBar, TripTile, TripTiles, type TripTileProps } from "@/components/tp";
import { formatThaiDateRange } from "@/domain/thai-date";
import type { TripGroup } from "@/domain/trip-phase";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { listTripsFor, type TripCard } from "@/server/data/trips";
import { format, getStrings } from "@/strings";
import { themeKey } from "../trips/_components/look-draft";
import { signOut } from "../actions";

const GROUP_ORDER: TripGroup[] = ["current", "upcoming", "closed"];

// S02 All trips: tiles in each Trip's colours, grouped current / upcoming / closed. The Trip in
// progress gets a wide tile; Create trip is the dashed tile among the upcoming ones.
export default async function HomePage() {
  await requireActor("/");
  const strings = getStrings();
  const trips = await listTripsFor(await getDataContext());

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={strings.home.heading} />

      {trips.length === 0 ? (
        <section className="flex flex-col items-center pt-7 text-center">
          <Sticker id="luggage" size={96} priority />
          <h2 className="m-0 mt-4 text-heading">{strings.home.empty}</h2>
          <p className="m-0 mt-1.5 text-[16px] leading-normal text-ink-muted">{strings.home.emptyLead}</p>
          <Link href="/trips/new" className={buttonVariants({ block: true, className: "mt-6" })}>
            <Icon icon={Plus} />
            {strings.home.createTrip}
          </Link>
        </section>
      ) : (
        GROUP_ORDER.map((group) => {
          const inGroup = trips.filter((t) => t.group === group);
          // Upcoming always shows: it holds the Create trip tile.
          if (inGroup.length === 0 && group !== "upcoming") return null;
          return (
            <section key={group} aria-labelledby={`group-${group}`}>
              <h2 id={`group-${group}`} className="m-0 mt-6 mb-2.5 text-label text-ink-muted">
                {strings.home.groups[group]}
              </h2>
              <TripTiles>
                {inGroup.map((trip) => (
                  <TripTile key={trip.id} {...tileProps(trip)} />
                ))}
                {group === "upcoming" ? <AddTripTile href="/trips/new" label={strings.home.createTrip} /> : null}
              </TripTiles>
            </section>
          );
        })
      )}

      <form action={signOut} className="mt-auto self-center pt-8">
        <Button type="submit" variant="ghost" size="sm">
          {strings.home.signOut}
        </Button>
      </form>
    </main>
  );
}

function tileProps(trip: TripCard): TripTileProps {
  const strings = getStrings();
  const meta = `${formatThaiDateRange(trip.startDate, trip.endDate)} · ${format(strings.home.members, { count: trip.memberCount })}`;
  const status: TripTileProps["status"] =
    trip.group === "closed"
      ? { text: strings.trip.phase.closed, variant: "line" }
      : trip.group === "current"
        ? { text: strings.trip.phase[trip.phase], variant: "sun" }
        : undefined;
  return {
    href: `/trips/${trip.id}`,
    theme: themeKey(trip.look.theme),
    code: trip.look.code,
    sticker: trip.look.sticker,
    name: trip.name,
    meta,
    status,
    wide: trip.group === "current",
    closed: trip.group === "closed",
  };
}
