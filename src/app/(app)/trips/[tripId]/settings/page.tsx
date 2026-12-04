import { notFound } from "next/navigation";
import { List, ListRow, Section, TopBar } from "@/components/tp";
import { formatThaiDateRange } from "@/domain/thai-date";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getReceivingAccountFor } from "@/server/data/pool-wallets";
import { getTripFor } from "@/server/data/trips";
import { getStrings } from "@/strings";
import { ReceivingAccountRow } from "../../_components/receiving-account";
import { SavedToast } from "../collections/[collectionId]/_components/saved-toast";
import { LookEditor } from "./_components/look-editor";

// S17 Trip settings: the Trip creator only, and only while the Trip is not Closed. Anyone else gets
// "not found", the same as a Trip they can't see. The look is here; the Money holder is SUC-9.
// The LINE group link (SUC-16) has its own page, linked from here.
export default async function TripSettingsPage({ params, searchParams }: PageProps<"/trips/[tripId]/settings">) {
  const { tripId } = await params;
  const query = await searchParams;
  await requireActor(`/trips/${encodeURIComponent(tripId)}/settings`);
  const ctx = await getDataContext();
  const [trip, account] = await Promise.all([getTripFor(ctx, tripId), getReceivingAccountFor(ctx, tripId)]);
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
      {/* The Trip creator who is also the Money holder changes the receiving account here too (SUC-48). */}
      {account ? (
        <div className="mb-6">
          <ReceivingAccountRow kind={account.kind} masked={account.masked} href={`/trips/${trip.id}/promptpay?from=settings`} />
        </div>
      ) : null}
      <Section title={strings.lineGroup.row} className="mb-8">
        <List>
          <ListRow href={`/trips/${trip.id}/line-group`} title={strings.lineGroup.title} chevron />
        </List>
      </Section>
      {query.accountChanged === "1" ? <SavedToast message={strings.receivingAccount.change.toast} clearHref={`/trips/${trip.id}/settings`} /> : null}
    </main>
  );
}
