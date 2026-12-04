import Link from "next/link";
import { notFound } from "next/navigation";
import { Banner, buttonVariants, TopBar } from "@/components/tp";
import { formatBaht } from "@/domain/money";
import { bangkokToday } from "@/domain/trip-phase";
import { appUrl } from "@/server/app-url";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getCollectionFor } from "@/server/data/collections";
import { format, getStrings } from "@/strings";
import { recordPaymentAction } from "../actions";
import { CollectionDetail } from "./_components/collection-detail";
import { RecordPaymentSheet } from "./_components/record-payment-sheet";
import { collectionShareText } from "./_components/share-text";
import { ShareToGroupButton } from "./_components/share-to-group-button";

// S08 Collection detail: every Member of the Trip sees who has paid; anyone else gets "not found".
// `?created=1` is the first view after S07 (share prompt). `?member=<id>` opens the record sheet for
// the Trip creator or Money holder.
export default async function CollectionPage({ params, searchParams }: PageProps<"/trips/[tripId]/collections/[collectionId]">) {
  const { tripId, collectionId } = await params;
  const query = await searchParams;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  const path = `${tripPath}/collections/${encodeURIComponent(collectionId)}`;
  await requireActor(path);
  const today = bangkokToday();
  const view = await getCollectionFor(await getDataContext(), tripId, collectionId, today);
  if (!view) notFound();

  const t = getStrings().collections;
  const name = view.name ?? format(t.defaultName, { number: view.number });
  // While a new Money holder is asked, nothing can be recorded (the server refuses too).
  const canRecord = view.canManage && !view.isHolderChangePending;
  const me = view.members.find((m) => m.isViewer);
  const recording =
    canRecord && typeof query.member === "string"
      ? view.members.find((m) => m.memberId === query.member && m.status !== "exempt")
      : undefined;

  const shareSlot = view.canManage ? (
    <ShareToGroupButton
      text={collectionShareText({
        name,
        dueDate: view.dueDate,
        owedSatang: view.members.map((m) => m.owedSatang),
        payUrl: appUrl(`${path}/pay`),
      })}
    />
  ) : undefined;

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={name} backHref={tripPath} />
      {view.canManage && view.isHolderChangePending ? (
        <Banner variant="info" title={t.detail.holderPendingTitle} body={t.detail.holderPendingBody} className="mt-2 mb-4" />
      ) : null}
      <CollectionDetail
        summary={{
          collectionId: view.id,
          collectionNumber: view.number,
          name,
          dueDate: view.dueDate,
          isOverdue: view.isOverdue,
          ...view.totals,
        }}
        members={view.members}
        canRecord={canRecord}
        justCreated={query.created === "1"}
        shareSlot={shareSlot}
        recordHref={(memberId) => `${path}?member=${encodeURIComponent(memberId)}`}
      />
      {me && me.remainingSatang > 0 && me.status !== "waiting" ? (
        <div className="mt-auto pt-6">
          <Link href={`${path}/pay`} className={buttonVariants({ block: true })}>
            {format(t.detail.pay, { amount: formatBaht(me.remainingSatang) })}
          </Link>
        </div>
      ) : null}
      {recording ? (
        <RecordPaymentSheet
          key={recording.memberId}
          member={{ memberId: recording.memberId, displayName: recording.displayName }}
          owedSatang={recording.remainingSatang}
          today={today}
          action={recordPaymentAction.bind(null, tripId, collectionId)}
          closeHref={path}
          holderName={view.holderName ?? undefined}
        />
      ) : null}
    </main>
  );
}
