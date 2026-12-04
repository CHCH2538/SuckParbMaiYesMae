import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { Banner, ResultState, Section, TopBar, buttonVariants } from "@/components/tp";
import { formatThaiTime } from "@/domain/thai-date";
import { bangkokToday } from "@/domain/trip-phase";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { listSlipsToReviewFor } from "@/server/data/slip-review";
import { format, getStrings } from "@/strings";
import { ConfirmSlipSheet } from "./_components/confirm-slip-sheet";
import { RejectSlipSheet } from "./_components/reject-slip-sheet";
import { SlipCard, slipOpenerId } from "./_components/slip-card";
import { confirmSlipAction, rejectSlipAction } from "./actions";

// S14 Approvals: the Money holder's queue of waiting Slips, oldest first. Anyone else goes to the
// Trip home. `?confirm=<slipId>` opens the amount sheet, `?reject=<slipId>` the reject sheet. The bot
// links here (SUC-17).
export default async function ApprovalsPage({ params, searchParams }: PageProps<"/trips/[tripId]/approvals">) {
  const { tripId } = await params;
  const query = await searchParams;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  const path = `${tripPath}/approvals`;
  await requireActor(path);
  const queue = await listSlipsToReviewFor(await getDataContext(), tripId);
  if (!queue) redirect(tripPath);

  const t = getStrings().approvals;
  const today = bangkokToday();
  const canDecide = !queue.isHolderChanging;
  const pick = (key: string) => {
    const slipId = query[key];
    return canDecide && typeof slipId === "string" ? queue.slips.find((s) => s.slipId === slipId) : undefined;
  };
  const confirming = pick("confirm");
  const rejecting = pick("reject");
  const href = (key: string, slipId: string) => `${path}?${key}=${encodeURIComponent(slipId)}`;

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={t.title} backHref={tripPath} />
      {queue.isHolderChanging ? <Banner variant="info" title={t.holderChangingTitle} body={t.holderChangingBody} className="mt-2 mb-4" /> : null}
      {queue.slips.length === 0 ? (
        <ResultState
          icon={Check}
          glyph="solid"
          className="flex-1"
          title={t.clearTitle}
          body={t.clearBody}
          action={
            <Link href={tripPath} className={buttonVariants({ variant: "secondary", block: true })}>
              {t.backToTrip}
            </Link>
          }
        />
      ) : (
        <Section title={format(t.slips, { count: queue.slips.length })}>
          {queue.slips.map((slip) => (
            <SlipCard
              key={slip.slipId}
              slip={slip}
              today={today}
              canDecide={canDecide}
              confirmHref={href("confirm", slip.slipId)}
              rejectHref={href("reject", slip.slipId)}
            />
          ))}
        </Section>
      )}
      {confirming && !confirming.isForEarlierHolder ? (
        <ConfirmSlipSheet
          key={confirming.slipId}
          slip={confirming}
          sentTime={formatThaiTime(confirming.sentAt, today)}
          action={confirmSlipAction.bind(null, tripId, confirming.slipId)}
          closeHref={path}
          openerId={slipOpenerId.confirm(confirming.slipId)}
        />
      ) : rejecting ? (
        <RejectSlipSheet
          key={rejecting.slipId}
          slip={rejecting}
          holderName={queue.holderName}
          sentTime={formatThaiTime(rejecting.sentAt, today)}
          action={rejectSlipAction.bind(null, tripId, rejecting.slipId)}
          closeHref={path}
          openerId={slipOpenerId.reject(rejecting.slipId)}
        />
      ) : null}
    </main>
  );
}
