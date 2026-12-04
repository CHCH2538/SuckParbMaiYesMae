import type { ActionResult } from "@/lib/action-result";

/** The six categories every Trip starts with. They carry a key for their icon; added ones don't. */
export type DefaultCategoryKey = "food" | "drinks" | "stay" | "transport" | "activities" | "other";

export type ExpenseCategory = {
  categoryId: string;
  /** "อาหาร", as the server names it. */
  name: string;
  defaultKey?: DefaultCategoryKey;
};

export type ExpenseMember = {
  memberId: string;
  displayName: string;
  /** The signed-in person: "(ฉัน)" after the name. */
  isViewer?: boolean;
  /**
   * Edit only: a Left member who is in the expense's stored split. Their share stays unless the
   * Trip creator or Money holder takes them out, and once out they can't be put back.
   */
  isLeft?: boolean;
};

/**
 * What an expense Server Action returns. The ActionResult shape, plus `closed` when the Trip was
 * Closed while the form or sheet was open: that gets its own line instead of the generic one.
 */
export type ExpenseActionResult = ActionResult | { ok: false; error: "closed" };

/** A Server Action passed to an expense form or sheet, through useActionState. */
export type ExpenseFormAction = (state: ExpenseActionResult | null, formData: FormData) => Promise<ExpenseActionResult>;

/**
 * `addCategory`: a Server Action called directly (not through a form). The ActionResult shape with
 * the new category as data; `invalid` reports `name` with `required` or `too_long`. A name the Trip
 * already has (after trim and NFC, ignoring case) is `duplicate` with the existing category's id.
 */
export type AddCategoryResult = ActionResult<ExpenseCategory> | { ok: false; error: "duplicate"; existingId: string };

export type AddCategoryAction = (name: string) => Promise<AddCategoryResult>;
