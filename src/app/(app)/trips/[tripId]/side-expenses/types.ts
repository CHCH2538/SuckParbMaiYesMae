import type { ActionResult } from "@/lib/action-result";

/**
 * What a Side expense action returns to its form (SUC-23). `invalid` issues name a field and a code:
 * amount (required, invalid, too_small), spentOn (required, invalid, future), categoryId (invalid),
 * note (too_long), chargedTo (required), member (too_small, invalid, too_big). `forbidden`: not the
 * Member who recorded it, or not a Member. `closed`: the Trip was Closed. `failed`: anything else.
 * Types only: safe to import from client components.
 */
export type SideExpenseActionResult = ActionResult | { ok: false; error: "closed" };

/** A Server Action passed to a Side expense form, through useActionState. */
export type SideExpenseFormAction = (state: SideExpenseActionResult | null, formData: FormData) => Promise<SideExpenseActionResult>;
