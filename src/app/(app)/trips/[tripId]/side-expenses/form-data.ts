/**
 * FormData from the Side expense form (SUC-23) → mutation input. Plain text only: the data layer parses
 * the amount and date again, checks every Member and category against the Trip, and splits on its own.
 * Who paid is never read from the form: it is the signed-in Member who records it.
 */

const text = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

/** `member` repeats, one per chosen memberId, only when `chargedTo` is "some". */
export function sideExpenseInput(tripId: string, formData: FormData) {
  return {
    tripId,
    amount: text(formData, "amount"),
    spentOn: text(formData, "spentOn"),
    categoryId: text(formData, "categoryId"),
    note: text(formData, "note"),
    chargedTo: text(formData, "chargedTo"),
    member: formData.getAll("member").filter((value): value is string => typeof value === "string"),
  };
}
