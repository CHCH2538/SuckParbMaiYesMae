import { notFound } from "next/navigation";
import { bangkokToday } from "@/domain/trip-phase";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getItineraryFor } from "@/server/data/itinerary";
import { getMoneyHolderRequestFor } from "@/server/data/pool-wallets";
import { listSideExpensesFor } from "@/server/data/side-expenses";
import { listSlipsToReviewFor } from "@/server/data/slip-review";
import { myRejectionsFor } from "@/server/data/slips";
import { getTripHomeFor } from "@/server/data/trip-home";
import { format, getStrings } from "@/strings";
import { themeKey } from "../_components/look-draft";
import { ApprovalsBlock } from "./approvals/_components/approvals-block";
import { SavedToast } from "./collections/[collectionId]/_components/saved-toast";
import { PoolLogList } from "./pool-log/_components/pool-log-list";
import { itineraryDayAnchor, nextItinerary } from "./itinerary/_components/itinerary-order";
import { SideExpensesSection } from "./side-expenses/_components/side-expense-list";
import { sideExpenseRowData, sideExpensesPath } from "./side-expenses/row-data";
import { SpendingSection } from "./_components/spending/spending-section";
import { TripHome } from "./_components/trip-home";

/** `?deleted=<number>` from deleteCollectionAction: a Collection number (1–1000), nothing else. */
const DELETED = /^[1-9]\d{0,3}$/;
/** How many of the latest Side expenses the Trip home shows. */
const HOME_SIDE_EXPENSES = 3;

// S06 Trip home: every Member of the Trip sees it; anyone else gets "not found".
export default async function TripPage({ params, searchParams }: PageProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  const { deleted } = await searchParams;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  await requireActor(tripPath);
  const ctx = await getDataContext();
  const today = bangkokToday();
  // The queue is the Money holder's only (null for anyone else); rejections are the viewer's own only.
  const [home, holderRequest, queue, rejections, side, plan] = await Promise.all([
    getTripHomeFor(ctx, tripId, today),
    getMoneyHolderRequestFor(ctx, tripId),
    listSlipsToReviewFor(ctx, tripId),
    myRejectionsFor(ctx, tripId),
    listSideExpensesFor(ctx, tripId),
    getItineraryFor(ctx, tripId, today),
  ]);
  if (!home) notFound();

  const strings = getStrings();
  const collectionPath = (collectionId: string) => `${tripPath}/collections/${encodeURIComponent(collectionId)}`;
  const deletedNumber = typeof deleted === "string" && DELETED.test(deleted) ? Number(deleted) : null;
  // TODO(SUC-22 UI): the Advance repayment row (money out) is the designer's; held back until it lands.
  const recent = home.recentPoolLog.filter((entry) => entry.kind !== "advanceRepayment").map((entry) => ({
    ...entry,
    href:
      entry.kind === "poolExpense"
        ? `${tripPath}/expenses/${encodeURIComponent(entry.expenseId)}?from=home`
        : collectionPath(entry.collection.collectionId),
  }));
  const waiting = queue?.slips ?? [];
  // SUC-25: shown in the Trip phase only (TripHome places it there).
  const spending = {
    ...home.spending,
    categories: home.spending.categories.map((c) => ({ ...c, href: `${tripPath}/pool-log?category=${encodeURIComponent(c.categoryId)}` })),
  };
  // SUC-23: the latest Side expenses (already newest first). A Closed Trip with none shows no section.
  const sidePath = sideExpensesPath(tripId);
  const sideRows = (side?.sideExpenses ?? [])
    .slice(0, HOME_SIDE_EXPENSES)
    .map((s) => sideExpenseRowData(s, `${sidePath}/${encodeURIComponent(s.sideExpenseId)}?from=home`));
  const sideExpensesSlot =
    side && (side.canRecord || sideRows.length > 0) ? (
      <SideExpensesSection rows={sideRows} listHref={sidePath} addHref={side.canRecord ? `${sidePath}?side=new` : undefined} />
    ) : undefined;
  // SUC-19: the next three items. With a plan but nothing left from today on, the section goes.
  const itineraryPath = `${tripPath}/itinerary`;
  const nextItems = plan ? nextItinerary(plan.items, plan.startDate, plan.endDate, plan.today) : [];
  const itinerary = plan && (nextItems.length > 0 || plan.items.length === 0) ? nextItems : undefined;
  const duringTrip = plan !== null && plan.today >= plan.startDate && plan.today <= plan.endDate;

  return (
    <main className="flex flex-1 flex-col">
      <TripHome
        trip={{ ...home.trip, look: { ...home.trip.look, theme: themeKey(home.trip.look.theme) } }}
        phaseInfo={home.phaseInfo}
        viewer={home.viewer}
        moneyHolderName={home.moneyHolderName}
        pool={home.pool}
        collections={home.collections.map((c) => {
          // A rejected Slip shows only while the viewer still owes for it (status back to unpaid).
          const rejection = c.viewer.status === "unpaid" || c.viewer.status === "partial" ? rejections.get(c.collectionId) : undefined;
          return {
            ...c,
            viewer: rejection ? { ...c.viewer, rejection: { byName: rejection.byName, reason: rejection.reason } } : c.viewer,
            detailHref: collectionPath(c.collectionId),
            payHref: `${collectionPath(c.collectionId)}/pay`,
            slipHref: `${collectionPath(c.collectionId)}/slip?new=1`,
          };
        })}
        balance={home.myBalance}
        itinerary={itinerary}
        recentPoolLog={recent.length > 0 ? <PoolLogList entries={recent} grouping="none" /> : null}
        spendingSlot={<SpendingSection {...spending} today={today} poolLogHref={`${tripPath}/pool-log?dir=out`} />}
        sideExpensesSlot={sideExpensesSlot}
        moneyHolderRequest={
          holderRequest ? { requestedBy: holderRequest.requestedBy, href: `${tripPath}/members#holder-request` } : undefined
        }
        approvalsSlot={waiting.length > 0 ? <ApprovalsBlock slips={waiting} today={today} href={`${tripPath}/approvals`} /> : undefined}
        approvalsCount={waiting.length > 0 ? waiting.length : undefined}
        hrefs={{
          trips: "/",
          settings: `${tripPath}/settings`,
          members: `${tripPath}/members`,
          balance: `${tripPath}/balance/${encodeURIComponent(home.viewer.memberId)}`,
          poolLog: `${tripPath}/pool-log`,
          newCollection: `${tripPath}/collections/new`,
          newExpense: `${tripPath}/pool-log?expense=new`,
          invite: `${tripPath}/invite`,
          itinerary: duringTrip ? `${itineraryPath}#${itineraryDayAnchor(plan.today)}` : itineraryPath,
          newItinerary: plan?.canEdit ? `${itineraryPath}?item=new` : undefined,
        }}
      />
      {deletedNumber !== null ? (
        <SavedToast message={format(strings.collections.deleted, { number: deletedNumber })} aboveTabBar />
      ) : null}
    </main>
  );
}
