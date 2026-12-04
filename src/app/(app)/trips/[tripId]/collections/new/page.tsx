import { notFound } from "next/navigation";
import { TopBar } from "@/components/tp";
import { bangkokToday } from "@/domain/trip-phase";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getNewCollectionFor } from "@/server/data/collections";
import { getStrings } from "@/strings";
import { createCollectionAction } from "../actions";
import { NewCollectionForm } from "./_components/new-collection-form";

// S07 New Collection: the Trip creator or Money holder only. Anyone else gets "not found".
export default async function NewCollectionPage({ params }: PageProps<"/trips/[tripId]/collections/new">) {
  const { tripId } = await params;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  await requireActor(`${tripPath}/collections/new`);
  const form = await getNewCollectionFor(await getDataContext(), tripId);
  if (!form) notFound();

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={getStrings().collections.new.title} backHref={tripPath} />
      <NewCollectionForm
        members={form.members}
        collectionNumber={form.collectionNumber}
        today={bangkokToday()}
        action={createCollectionAction.bind(null, tripId)}
      />
    </main>
  );
}
