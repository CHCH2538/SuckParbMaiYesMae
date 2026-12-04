// Pure helpers shared by the Advance screens (no "use client": rows, detail and sheets all use them).
import { Check, CircleCheckBig, Clock, X, type LucideIcon } from "lucide-react";
import type { PillVariant } from "@/components/tp";
import type { Satang } from "@/domain/money";
import { format, getStrings } from "@/strings";
import type { ExpenseActionResult } from "../../expenses/_components/types";
import type { Advance, AdvanceState } from "./types";

/** What is paid back so far, and what the Pool wallet still owes the payer. 0 and the whole amount until approved. */
export function advancePaidBack(advance: Pick<Advance, "satang" | "decision">): { paidSatang: Satang; owedSatang: Satang } {
  const paidSatang = advance.decision.status === "approved" ? advance.decision.paybacks.reduce((sum, p) => sum + p.satang, 0) : 0;
  return { paidSatang, owedSatang: Math.max(0, advance.satang - paidSatang) };
}

/** Which of the five ways it reads. */
export function advanceState(advance: Pick<Advance, "satang" | "decision">): AdvanceState {
  const { decision } = advance;
  if (decision.status !== "approved") return decision.status;
  const { paidSatang, owedSatang } = advancePaidBack(advance);
  if (paidSatang === 0) return "approved";
  return owedSatang === 0 ? "paidBack" : "partlyPaidBack";
}

/**
 * The pill for each state: a word with its own icon, never colour alone. Waiting is an outline clock,
 * counted is solid ink, rejected is tomato.
 */
export const ADVANCE_PILL: Record<AdvanceState, { variant: PillVariant; icon: LucideIcon }> = {
  pending: { variant: "wait", icon: Clock },
  approved: { variant: "paid", icon: Check },
  partlyPaidBack: { variant: "paid", icon: Check },
  paidBack: { variant: "paid", icon: CircleCheckBig },
  rejected: { variant: "alert", icon: X },
};

/** "ต้นหรือแพร": the people who can approve, by name. One name when the Trip creator holds the money. */
export function approversText(names: readonly string[]): string {
  return [...new Set(names)].join(getStrings().advances.approversJoin);
}

/** "บีม" or "บีม (ฉัน)". */
export function payerLabel(member: { displayName: string; isViewer?: boolean }): string {
  return member.isViewer ? format(getStrings().advances.viewer, { name: member.displayName }) : member.displayName;
}

/**
 * Why an Advance action can't go on, if it can't: the Trip was Closed, the viewer may no longer do it,
 * or the Advance changed after the screen was opened (`invalid` / `version` / `changed`).
 */
export function advanceBlock(state: ExpenseActionResult | null): "closed" | "forbidden" | "changed" | null {
  if (!state || state.ok) return null;
  if (state.error === "closed" || state.error === "forbidden") return state.error;
  if (state.error === "invalid" && state.issues.some((i) => i.path === "version")) return "changed";
  return null;
}
