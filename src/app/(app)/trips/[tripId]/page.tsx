import { notFound } from "next/navigation";
import { Plus, UserRoundCheck } from "lucide-react";
import { List, ListRow, RowIcon } from "@/components/tp";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getMoneyHolderRequestFor } from "@/server/data/pool-wallets";
import { getTripHomeFor } from "@/server/data/trip-home";
import { format, getStrings } from "@/strings";
import { themeKey } from "../_components/look-draft";
import { SavedToast } from "./collections/[collectionId]/_components/saved-toast";
import { PoolLogList } from "./pool-log/_components/pool-log-list";
import { TripHome } from "./_components/trip-home";

/** `?deleted=<number>` from deleteCollectionAction: a Collection number (1–1000), nothing else. */
const DELETED = /^[1-9]\d{0,3}$/;

// S06 Trip home: every Member of the Trip sees it; anyone else gets "not found".
export default async function TripPage({ params, searchParams }: PageProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  const { deleted } = await searchParams;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  await requireActor(tripPath);
  const ctx = await getDataContext();
  const [home, holderRequest] = await Promise.all([getTripHomeFor(ctx, tripId), getMoneyHolderRequestFor(ctx, tripId)]);
  if (!home) notFound();

  const strings = getStrings();
  const collectionPath = (collectionId: string) => `${tripPath}/collections/${encodeURIComponent(collectionId)}`;
  const deletedNumber = typeof deleted === "string" && DELETED.test(deleted) ? Number(deleted) : null;
  const recent = home.recentPoolLog.map((entry) => ({ ...entry, href: collectionPath(entry.collection.collectionId) }));
  // TripHome offers "เริ่มเก็บเงิน" only while there is no Collection: a later one starts from here.
  const canStartAnother = home.viewer.canCreateCollection && home.collections.length > 0;

  return (
    <main className="flex flex-1 flex-col">
      <TripHome
        trip={{ ...home.trip, look: { ...home.trip.look, theme: themeKey(home.trip.look.theme) } }}
        phaseInfo={home.phaseInfo}
        viewer={home.viewer}
        moneyHolderName={home.moneyHolderName}
        pool={home.pool}
        collections={home.collections.map((c) => ({
          ...c,
          detailHref: collectionPath(c.collectionId),
          payHref: `${collectionPath(c.collectionId)}/pay`,
        }))}
        balance={home.balance}
        recentPoolLog={recent.length > 0 ? <PoolLogList entries={recent} grouping="none" /> : null}
        approvalsSlot={
          holderRequest || canStartAnother ? (
            <List className="mt-4">
              {holderRequest ? (
                <ListRow
                  href={`${tripPath}/members#holder-request`}
                  chevron
                  lead={<RowIcon icon={UserRoundCheck} />}
                  title={format(strings.members.request.tripHomeLink, { name: holderRequest.requestedBy })}
                />
              ) : null}
              {canStartAnother ? (
                <ListRow href={`${tripPath}/collections/new`} chevron lead={<RowIcon icon={Plus} />} title={strings.collections.list.new} />
              ) : null}
            </List>
          ) : undefined
        }
        hrefs={{
          trips: "/",
          settings: `${tripPath}/settings`,
          members: `${tripPath}/members`,
          poolLog: `${tripPath}/pool-log`,
          newCollection: `${tripPath}/collections/new`,
          invite: `${tripPath}/invite`,
        }}
      />
      {deletedNumber !== null ? <SavedToast message={format(strings.collections.deleted, { number: deletedNumber })} /> : null}
    </main>
  );
}
