import { notFound } from "next/navigation";
import { getStrings } from "@/strings";
import { SavedToast } from "../../collections/[collectionId]/_components/saved-toast";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getPoolExpenseFor } from "@/server/data/pool-expenses";
import { addExpenseCategoryAction, deletePoolExpenseAction, updatePoolExpenseAction } from "../actions";
import { DeleteExpenseSheet } from "../_components/delete-expense-sheet";
import { ExpenseDetail } from "../_components/expense-detail";
import { PoolExpenseForm } from "../_components/pool-expense-form";

// S13 Expense detail: every Member of the Trip sees it; anyone else (or another Trip's expense) gets
// "not found". For the Trip creator or Money holder of an open Trip: `?edit=1` opens the S11 edit
// sheet and `?delete=1` the delete step. `?from=home` or `?from=balance&member=<id>` sends Back where the
// person came from (else the Pool log); `?edited=1` shows the one-time "saved" toast.
export default async function ExpensePage({ params, searchParams }: PageProps<"/trips/[tripId]/expenses/[expenseId]">) {
  const { tripId, expenseId } = await params;
  const query = await searchParams;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  const path = `${tripPath}/expenses/${encodeURIComponent(expenseId)}`;
  await requireActor(path);
  const view = await getPoolExpenseFor(await getDataContext(), tripId, expenseId);
  if (!view) notFound();

  const { expense, form } = view;
  const isEditing = form !== null && query.edit === "1";
  const isDeleting = view.canManage && query.delete === "1";
  const back = backTarget(tripPath, query);
  // Keep `from` on the sheets' links, so closing one still knows the way back.
  const withFrom = (extra: Record<string, string> = {}) => {
    const q = new URLSearchParams({ ...back.query, ...extra }).toString();
    return q ? `${path}?${q}` : path;
  };

  return (
    <main className="flex flex-1 flex-col pb-8">
      <ExpenseDetail
        expense={expense}
        manage={view.canManage ? { editHref: withFrom({ edit: "1" }), deleteHref: withFrom({ delete: "1" }) } : undefined}
        historyHref={`${tripPath}/pool-log/history?record=${encodeURIComponent(expense.expenseId)}`}
        backHref={back.href}
      />
      {isEditing ? (
        <PoolExpenseForm
          members={form.members}
          categories={form.categories}
          defaultCategoryId={form.defaultCategoryId}
          today={form.today}
          initial={form.initial}
          addCategory={form.canAddCategory ? addExpenseCategoryAction.bind(null, tripId) : undefined}
          poolSatang={form.poolSatang}
          moneyHolderName={form.moneyHolderName}
          action={updatePoolExpenseAction.bind(null, tripId, expenseId)}
          closeHref={withFrom()}
        />
      ) : null}
      {isDeleting ? (
        <DeleteExpenseSheet
          expense={{ expenseId: expense.expenseId, title: expense.title, satang: expense.satang }}
          action={deletePoolExpenseAction.bind(null, tripId, expenseId)}
          closeHref={withFrom()}
        />
      ) : null}
      {query.edited === "1" ? <SavedToast message={getStrings().expenses.toast.edited} clearHref={withFrom()} /> : null}
    </main>
  );
}

const ID = /^[A-Za-z0-9._-]{1,64}$/;

/** Where Back goes, and the query that keeps it. Anything unexpected falls back to the Pool log. */
function backTarget(tripPath: string, query: Record<string, string | string[] | undefined>): { href: string; query: Record<string, string> } {
  if (query.from === "home") return { href: tripPath, query: { from: "home" } };
  if (query.from === "balance" && typeof query.member === "string" && ID.test(query.member)) {
    return { href: `${tripPath}/balance/${encodeURIComponent(query.member)}`, query: { from: "balance", member: query.member } };
  }
  return { href: `${tripPath}/pool-log`, query: {} };
}
