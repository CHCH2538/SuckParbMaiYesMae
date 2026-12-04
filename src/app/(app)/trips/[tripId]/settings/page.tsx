import { notFound } from "next/navigation";
import { List, ListRow, Section, TopBar } from "@/components/tp";
import { formatThaiDateRange } from "@/domain/thai-date";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getDeleteTripFactsFor } from "@/server/data/trip-lifecycle";
import { getTripFor } from "@/server/data/trips";
import { getStrings } from "@/strings";
import { SavedToast } from "../collections/[collectionId]/_components/saved-toast";
import { ArchiveTripSheet } from "./_components/archive-trip-sheet";
import { DeleteTripSheet } from "./_components/delete-trip-sheet";
import { LookEditor } from "./_components/look-editor";
import { lifecycleOpenerIds, TripLifecycleSection } from "./_components/trip-lifecycle-section";
import { archiveTripAction, deleteTripAction, unarchiveTripAction } from "./actions";

// S17 Trip settings: the Trip creator only. Anyone else gets "not found", the same as a Trip they can't
// see. The look and the LINE group link (SUC-16) only while the Trip accepts changes; archive, bring
// back and delete (SUC-46) in every phase, Closed or archived too.
export default async function TripSettingsPage({ params, searchParams }: PageProps<"/trips/[tripId]/settings">) {
  const { tripId } = await params;
  const query = await searchParams;
  await requireActor(`/trips/${encodeURIComponent(tripId)}/settings`);
  const ctx = await getDataContext();
  const trip = await getTripFor(ctx, tripId);
  if (!trip || !trip.isCreator) notFound();

  const strings = getStrings();
  const here = `/trips/${trip.id}/settings`;
  const sheetHref = (sheet: "archive" | "delete") => `${here}?${sheet}=1`;
  const editable = !trip.closed && !trip.archived;
  const sheet = query.archive === "1" && !trip.archived ? "archive" : query.delete === "1" ? "delete" : null;
  const facts = sheet === "delete" ? await getDeleteTripFactsFor(ctx, trip.id) : null;
  const toast = query.archived === "1" ? strings.tripLifecycle.toast.archived : query.unarchived === "1" ? strings.tripLifecycle.toast.unarchived : null;

  return (
    <main className="flex flex-1 flex-col">
      <TopBar title={strings.trip.settings.title} backHref={`/trips/${trip.id}`} />
      {editable ? (
        <>
          <LookEditor
            tripId={trip.id}
            look={trip.look}
            destination={trip.destination}
            preview={{ name: trip.name, meta: formatThaiDateRange(trip.startDate, trip.endDate) }}
          />
          <Section title={strings.lineGroup.row}>
            <List>
              <ListRow href={`/trips/${trip.id}/line-group`} title={strings.lineGroup.title} chevron />
            </List>
          </Section>
        </>
      ) : null}
      <TripLifecycleSection
        tripId={trip.id}
        archived={trip.archived}
        archiveHref={sheetHref("archive")}
        deleteHref={sheetHref("delete")}
        unarchiveAction={unarchiveTripAction.bind(null, trip.id)}
      />
      {sheet === "archive" ? (
        <ArchiveTripSheet tripId={trip.id} action={archiveTripAction.bind(null, trip.id)} closeHref={here} openerId={lifecycleOpenerIds.archive} />
      ) : null}
      {sheet === "delete" && facts ? (
        <DeleteTripSheet
          tripId={trip.id}
          tripName={trip.name}
          {...facts}
          // Archive first when money is recorded; an archived Trip has nothing to offer instead.
          hasMoney={facts.hasMoney && !trip.archived}
          archiveHref={sheetHref("archive")}
          action={deleteTripAction.bind(null, trip.id)}
          closeHref={here}
          openerId={lifecycleOpenerIds.delete}
        />
      ) : null}
      {toast ? <SavedToast message={toast} clearHref={here} /> : null}
    </main>
  );
}
