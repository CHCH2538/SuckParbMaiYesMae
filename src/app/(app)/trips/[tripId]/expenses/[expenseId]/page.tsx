import { notFound } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getPoolExpenseFor } from "@/server/data/pool-expenses";
import { addExpenseCategoryAction, deletePoolExpenseAction, updatePoolExpenseAction } from "../actions";
import { DeleteExpenseSheet } from "../_components/delete-expense-sheet";
import { ExpenseDetail } from "../_components/expense-detail";
import { PoolExpenseForm } from "../_components/pool-expense-form";

// S13 Expense detail: every Member of the Trip sees it; anyone else (or another Trip's expense) gets
// "not found". For the Trip creator or Money holder of an open Trip: `?edit=1` opens the S11 edit
// sheet and `?delete=1` the delete step.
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

  return (
    <main className="flex flex-1 flex-col pb-8">
      <ExpenseDetail
        expense={expense}
        manage={view.canManage ? { editHref: `${path}?edit=1`, deleteHref: `${path}?delete=1` } : undefined}
        historyHref={`${tripPath}/pool-log/history?record=${encodeURIComponent(expense.expenseId)}`}
        backHref={`${tripPath}/pool-log`}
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
          closeHref={path}
        />
      ) : null}
      {isDeleting ? (
        <DeleteExpenseSheet
          expense={{ expenseId: expense.expenseId, title: expense.title, satang: expense.satang }}
          action={deletePoolExpenseAction.bind(null, tripId, expenseId)}
          closeHref={path}
        />
      ) : null}
    </main>
  );
}
