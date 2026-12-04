import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { Banner, ResultState, Section, TopBar, buttonVariants } from "@/components/tp";
import { formatThaiTime } from "@/domain/thai-date";
import { bangkokToday } from "@/domain/trip-phase";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getSlipDecisionFor, listSlipsToReviewFor } from "@/server/data/slip-review";
import { format, getStrings } from "@/strings";
import { CelebrationShare } from "../_components/celebration-share";
import { loadCelebrationShare } from "../_components/load-celebration-share";
import { SavedToast } from "../collections/[collectionId]/_components/saved-toast";
import { ConfirmSlipSheet } from "./_components/confirm-slip-sheet";
import { decisionToastText } from "./_components/decision-toast";
import { RejectSlipSheet } from "./_components/reject-slip-sheet";
import { SlipCard, slipOpenerId } from "./_components/slip-card";
import { confirmSlipAction, rejectSlipAction } from "./actions";

// S14 Approvals: the Money holder's queue of waiting Slips, oldest first. Anyone else goes to the
// Trip home. `?confirm=<slipId>` opens the amount sheet, `?reject=<slipId>` the reject sheet, and
// `?confirmed=<slipId>` / `?rejected=<slipId>` show the toast once after deciding. The bot links here (SUC-17).
// After a confirm, `&payment=<paymentId>` offers the celebration card to share when the bot couldn't push it (SUC-45).
export default async function ApprovalsPage({ params, searchParams }: PageProps<"/trips/[tripId]/approvals">) {
  const { tripId } = await params;
  const query = await searchParams;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  const path = `${tripPath}/approvals`;
  await requireActor(path);
  const ctx = await getDataContext();
  const queue = await listSlipsToReviewFor(ctx, tripId);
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
  const [toast, celebration] = await Promise.all([
    decisionToast(ctx, tripId, query.confirmed, query.rejected),
    typeof query.confirmed === "string" ? loadCelebrationShare(ctx, tripId, query.payment) : null,
  ]);

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={t.title} backHref={tripPath} />
      {queue.isHolderChanging ? <Banner variant="info" title={t.holderChangingTitle} body={t.holderChangingBody} className="mt-2 mb-4" /> : null}
      {celebration ? <CelebrationShare share={celebration} /> : null}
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
      {toast ? <SavedToast message={toast} clearHref={path} /> : null}
    </main>
  );
}

/**
 * The one-time toast after a decision. The query only names the Slip: what it says comes from the
 * records, and only when that Slip really was confirmed (or rejected) by this Money holder.
 */
async function decisionToast(
  ctx: Awaited<ReturnType<typeof getDataContext>>,
  tripId: string,
  confirmed: unknown,
  rejected: unknown,
): Promise<string | null> {
  const status = typeof confirmed === "string" ? "confirmed" : typeof rejected === "string" ? "rejected" : null;
  const slipId = status === "confirmed" ? confirmed : rejected;
  if (!status || typeof slipId !== "string") return null;
  const decision = await getSlipDecisionFor(ctx, tripId, slipId);
  return decision?.status === status ? decisionToastText(decision) : null;
}
