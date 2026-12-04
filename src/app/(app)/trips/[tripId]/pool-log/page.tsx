import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { buttonVariants, Icon, TopBar } from "@/components/tp";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { canRecordAdvanceFor, getNewAdvanceFor } from "@/server/data/advances";
import { canRecordPoolExpenseFor, getNewPoolExpenseFor } from "@/server/data/pool-expenses";
import { getPoolLogFor } from "@/server/data/pool-log";
import { getStrings } from "@/strings";
import { recordAdvanceAction } from "../advances/actions";
import { AdvanceForm } from "../advances/_components/advance-form";
import { PaidBySwitch } from "../advances/_components/advance-row";
import { advanceHref, advancePaybackEntry } from "../advances/row-data";
import { SavedToast } from "../collections/[collectionId]/_components/saved-toast";
import { addExpenseCategoryAction, recordPoolExpenseAction } from "../expenses/actions";
import { PoolExpenseForm } from "../expenses/_components/pool-expense-form";
import { POOL_LOG_LIMIT, poolLogHref, poolLogMoreHref, readPoolLogFilters } from "./_components/pool-log-href";
import { PoolLogScreen } from "./_components/pool-log-screen";

// S12 Pool log: every Member of the Trip sees the same list; anyone else gets "not found". Search,
// filters and paging come in the URL; the data layer drops a Member, Collection or category not in the
// Trip. For the Trip creator or Money holder of an open Trip, "เพิ่มรายจ่าย" opens S11 (`?expense=new`).
// SUC-22: any Member of an open Trip records an Advance (`?advance=new`): the Trip creator and Money
// holder through S11's "who paid" switch, anyone else through "บันทึกสำรองจ่าย".
export default async function PoolLogPage({ params, searchParams }: PageProps<"/trips/[tripId]/pool-log">) {
  const { tripId } = await params;
  const query = await searchParams;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  const basePath = `${tripPath}/pool-log`;
  await requireActor(basePath);
  const ctx = await getDataContext();
  const isAdding = query.expense === "new";
  const isAddingAdvance = !isAdding && query.advance === "new";
  const [view, canRecord, form, canRecordAdvance, advanceForm] = await Promise.all([
    getPoolLogFor(ctx, tripId, readPoolLogFilters(query)),
    canRecordPoolExpenseFor(ctx, tripId),
    isAdding ? getNewPoolExpenseFor(ctx, tripId) : null,
    canRecordAdvanceFor(ctx, tripId),
    isAddingAdvance ? getNewAdvanceFor(ctx, tripId) : null,
  ]);
  if (!view) notFound();

  const entries = view.entries.map((entry) =>
    entry.kind === "advanceRepayment"
      ? advancePaybackEntry(entry, advanceHref(tripId, entry.expenseId, "pool-log"))
      : {
          ...entry,
          href:
            entry.kind === "poolExpense"
              ? `${tripPath}/expenses/${encodeURIComponent(entry.expenseId)}`
              : `${tripPath}/collections/${encodeURIComponent(entry.collection.collectionId)}`,
        },
  );
  const canShowMore = view.hasMore && (view.filters.limit ?? POOL_LOG_LIMIT.start) < POOL_LOG_LIMIT.max;
  const t = getStrings();
  // The search and filters stay on while S11 is open and after it closes.
  const here = poolLogHref(basePath, view.filters);
  const addHref = `${here}${here.includes("?") ? "&" : "?"}expense=new`;
  const addAdvanceHref = `${here}${here.includes("?") ? "&" : "?"}advance=new`;
  const toast = query.added === "1" ? t.expenses.toast.added : query.deletedExpense === "1" ? t.expenses.toast.deleted : null;

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={t.poolLog.title} backHref={tripPath} />
      {/* A reading screen: adding an expense is a round secondary, as on the Trip home's Pool block, not
          the full-width primary (no offset block to collide with the totals). Its own row, clear of both. */}
      {canRecord ? (
        <p className="m-0 mt-space-2 mb-space-4">
          <Link href={addHref} scroll={false} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            <Icon icon={Plus} />
            <span>{t.expenses.form.titleNew}</span>
          </Link>
        </p>
      ) : canRecordAdvance ? (
        // SUC-22: a Member who can't record Pool expenses records what they paid with their own money.
        <p className="m-0 mt-space-2 mb-space-4">
          <Link href={addAdvanceHref} scroll={false} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            <Icon icon={Plus} />
            <span>{t.advances.form.titleNew}</span>
          </Link>
        </p>
      ) : null}
      <PoolLogScreen
        totals={view.totals}
        entries={entries}
        filters={view.filters}
        filterOptions={view.filterOptions}
        match={view.match}
        basePath={basePath}
        historyHref={`${basePath}/history`}
        moreHref={canShowMore ? poolLogMoreHref(basePath, view.filters) : undefined}
      />
      {form ? (
        <PoolExpenseForm
          members={form.members}
          categories={form.categories}
          defaultCategoryId={form.defaultCategoryId}
          today={form.today}
          addCategory={form.canAddCategory ? addExpenseCategoryAction.bind(null, tripId) : undefined}
          poolSatang={form.poolSatang}
          moneyHolderName={form.moneyHolderName}
          action={recordPoolExpenseAction.bind(null, tripId)}
          closeHref={here}
          paidBySlot={<PaidBySwitch current="pool" otherHref={addAdvanceHref} />}
        />
      ) : null}
      {advanceForm ? (
        <AdvanceForm
          tripId={tripId}
          payer={advanceForm.members.find((m) => m.isViewer)!}
          members={advanceForm.members}
          categories={advanceForm.categories}
          defaultCategoryId={advanceForm.defaultCategoryId}
          today={advanceForm.today}
          approverNames={advanceForm.approverNames}
          addCategory={advanceForm.isCreatorOrHolder ? addExpenseCategoryAction.bind(null, tripId) : undefined}
          action={recordAdvanceAction.bind(null, tripId)}
          closeHref={here}
          poolExpenseHref={advanceForm.isCreatorOrHolder ? addHref : undefined}
        />
      ) : null}
      {toast ? <SavedToast message={toast} clearHref={here} /> : null}
    </main>
  );
}
