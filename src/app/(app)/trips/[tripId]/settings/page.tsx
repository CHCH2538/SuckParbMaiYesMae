import { notFound } from "next/navigation";
import { List, ListRow, Section, TopBar } from "@/components/tp";
import { formatThaiDateRange } from "@/domain/thai-date";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getTripFor } from "@/server/data/trips";
import { getStrings } from "@/strings";
import { LookEditor } from "./_components/look-editor";

// S17 Trip settings: the Trip creator only, and only while the Trip is not Closed. Anyone else gets
// "not found", the same as a Trip they can't see. The look is here; the Money holder is SUC-9.
// The LINE group link (SUC-16) has its own page, linked from here.
export default async function TripSettingsPage({ params }: PageProps<"/trips/[tripId]/settings">) {
  const { tripId } = await params;
  await requireActor(`/trips/${encodeURIComponent(tripId)}/settings`);
  const trip = await getTripFor(await getDataContext(), tripId);
  if (!trip || !trip.isCreator || trip.closed) notFound();

  const strings = getStrings();
  return (
    <main className="flex flex-1 flex-col">
      <TopBar title={strings.trip.settings.title} backHref={`/trips/${trip.id}`} />
      <LookEditor
        tripId={trip.id}
        look={trip.look}
        destination={trip.destination}
        preview={{ name: trip.name, meta: formatThaiDateRange(trip.startDate, trip.endDate) }}
      />
      <Section title={strings.lineGroup.row} className="mb-8">
        <List>
          <ListRow href={`/trips/${trip.id}/line-group`} title={strings.lineGroup.title} chevron />
        </List>
      </Section>
    </main>
  );
}
