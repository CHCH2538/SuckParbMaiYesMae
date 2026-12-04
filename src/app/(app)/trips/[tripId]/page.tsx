import Link from "next/link";
import { notFound } from "next/navigation";
import { Settings } from "lucide-react";
import { IconButton } from "@/components/tp";
import { formatThaiDate, formatThaiDateRange } from "@/domain/thai-date";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { listCollectionsFor } from "@/server/data/collections";
import { getMoneyHolderRequestFor } from "@/server/data/pool-wallets";
import { getTripFor } from "@/server/data/trips";
import { format, getStrings } from "@/strings";

// Trip home placeholder: proves the Member-only check. The real Trip home (S06) is its own ticket.
export default async function TripPage({ params }: PageProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  await requireActor(`/trips/${encodeURIComponent(tripId)}`);
  const ctx = await getDataContext();
  const [trip, holderRequest, collections] = await Promise.all([
    getTripFor(ctx, tripId),
    getMoneyHolderRequestFor(ctx, tripId),
    listCollectionsFor(ctx, tripId),
  ]);
  if (!trip || !collections) notFound();
  const tripPath = `/trips/${encodeURIComponent(trip.id)}`;

  const strings = getStrings();
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-base underline">
          {strings.trip.back}
        </Link>
        {trip.isCreator && !trip.closed ? (
          <IconButton href={`/trips/${trip.id}/settings`} icon={Settings} label={strings.trip.settings.title} />
        ) : null}
      </div>
      <p className="text-6xl font-extrabold">{trip.look.code}</p>
      <h1 className="text-3xl font-bold">{trip.name}</h1>
      <p className="text-base">
        {trip.destination} · {formatThaiDateRange(trip.startDate, trip.endDate)}
      </p>
      <p className="text-base">{strings.trip.phase[trip.closed ? "closed" : trip.phase]}</p>
      {holderRequest ? (
        <Link href={`/trips/${encodeURIComponent(trip.id)}/members#holder-request`} className="text-base font-bold underline">
          {format(strings.members.request.tripHomeLink, { name: holderRequest.requestedBy })}
        </Link>
      ) : null}
      <Link href={`${tripPath}/members`} className="text-base underline">
        {strings.trip.members}
      </Link>
      {/* Collections (SUC-10) until the real Trip home (S06) lists them as DueBlocks. */}
      <h2 className="text-xl font-bold">{strings.collections.list.title}</h2>
      {collections.collections.map((c) => (
        <Link key={c.id} href={`${tripPath}/collections/${encodeURIComponent(c.id)}`} className="text-base underline">
          {c.name ?? format(strings.collections.defaultName, { number: c.number })} ·{" "}
          {format(strings.collections.list.due, { date: formatThaiDate(c.dueDate) })}
        </Link>
      ))}
      {collections.canManage ? (
        <Link href={`${tripPath}/collections/new`} className="text-base font-bold underline">
          {strings.collections.list.new}
        </Link>
      ) : null}
    </main>
  );
}
