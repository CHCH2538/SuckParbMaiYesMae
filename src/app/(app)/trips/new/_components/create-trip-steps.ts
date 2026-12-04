import { parseBaht } from "@/domain/money";
import { parsePromptPayId } from "@/domain/promptpay-id";
import { isTripCode } from "@/domain/trip-code";
import type { ActionIssue } from "@/lib/action-result";
import type { LookDraft } from "../../_components/look-draft";

/** The three Create trip steps (S03), in order. */
export const STEPS = ["details", "look", "money"] as const;
export type Step = (typeof STEPS)[number];

/** A Collection round planned on the money step: baht per person as typed, and a due date. */
export type RoundDraft = { key: number; amount: string; dueDate: string };

export type CreateTripDraft = {
  details: { name: string; destination: string; startDate: string; endDate: string };
  look: LookDraft;
  /** As typed. Sent once, on submit; never shown back unmasked after it is entered. */
  promptPayId: string;
  /** Saved as Collections "เก็บเงินรอบที่ 1, 2…". May be empty. */
  rounds: RoundDraft[];
};

/** A round's field, by its position: the server reports `rounds.<index>.amount`. */
export type RoundFieldName = `rounds.${number}.amount` | `rounds.${number}.dueDate`;
export type FieldName = "name" | "destination" | "startDate" | "endDate" | "code" | "promptPayId" | RoundFieldName;
export type FieldError = "required" | "invalid" | "beforeStart" | "too_small" | "past";
export type FieldErrors = Partial<Record<FieldName, FieldError>>;

const FIELD_STEP: Record<Exclude<FieldName, RoundFieldName>, Step> = {
  name: "details",
  destination: "details",
  startDate: "details",
  endDate: "details",
  code: "look",
  promptPayId: "money",
};

export const isRoundField = (field: FieldName): field is RoundFieldName => field.startsWith("rounds.");
const stepOf = (field: FieldName): Step => (isRoundField(field) ? "money" : FIELD_STEP[field]);

/**
 * What stops "ต่อไป" on a step. The server checks everything again (createTripInput); these checks
 * only save a round trip and point at the field. A past due date is left to the server, which knows
 * today's date in Bangkok.
 */
export function checkStep(step: Step, draft: CreateTripDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (step === "details") {
    const { name, destination, startDate, endDate } = draft.details;
    if (!name.trim()) errors.name = "required";
    if (!destination.trim()) errors.destination = "required";
    if (!startDate) errors.startDate = "required";
    if (!endDate) errors.endDate = "required";
    else if (startDate && endDate < startDate) errors.endDate = "beforeStart";
  }
  if (step === "look" && !isTripCode(draft.look.code)) errors.code = "invalid";
  if (step === "money") {
    if (!draft.promptPayId.trim()) errors.promptPayId = "required";
    else if (!parsePromptPayId(draft.promptPayId)) errors.promptPayId = "invalid";
    draft.rounds.forEach((round, index) => {
      const satang = round.amount.trim() ? parseBaht(round.amount) : undefined;
      if (satang === undefined) errors[`rounds.${index}.amount`] = "required";
      else if (satang === null) errors[`rounds.${index}.amount`] = "invalid";
      else if (satang === 0) errors[`rounds.${index}.amount`] = "too_small";
      if (!round.dueDate) errors[`rounds.${index}.dueDate`] = "required";
    });
  }
  return errors;
}

const ROUND_PATH = /^rounds\.\d+\.(amount|dueDate)$/;
const ROUND_CODES: readonly string[] = ["required", "invalid", "too_small", "past"];

function fieldError(path: string, code: string): [FieldName, FieldError] | null {
  switch (path) {
    case "details.name":
    case "details.destination":
    case "details.startDate":
      return [path.slice("details.".length) as FieldName, "required"];
    case "details.endDate":
      return ["endDate", "beforeStart"];
    case "look.code":
      return ["code", "invalid"];
    case "promptPayId":
      return ["promptPayId", "invalid"];
    default:
      if (!ROUND_PATH.test(path)) return null;
      return [path as RoundFieldName, ROUND_CODES.includes(code) ? (code as FieldError) : "invalid"];
  }
}

/**
 * Turns the server's issues (paths and codes only) into field errors, and picks the earliest step
 * that has one. `trip` / `too_many_trips` is the open-Trip cap. Anything else leaves `errors` empty,
 * and the form shows its generic error.
 */
export function errorsFromIssues(issues: ReadonlyArray<ActionIssue>): {
  step: Step;
  errors: FieldErrors;
  tooManyTrips: boolean;
} {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const found = fieldError(issue.path, issue.code);
    if (found && !errors[found[0]]) errors[found[0]] = found[1];
  }
  const steps = (Object.keys(errors) as FieldName[]).map((field) => STEPS.indexOf(stepOf(field)));
  const tooManyTrips = issues.some((i) => i.path === "trip" && i.code === "too_many_trips");
  return { step: STEPS[steps.length > 0 ? Math.min(...steps) : STEPS.length - 1]!, errors, tooManyTrips };
}
