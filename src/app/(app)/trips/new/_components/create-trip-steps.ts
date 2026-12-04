import { parsePromptPayId } from "@/domain/promptpay-id";
import { isTripCode } from "@/domain/trip-code";
import type { ActionIssue } from "@/lib/action-result";
import type { LookDraft } from "../../_components/look-draft";

/** The three Create trip steps (S03), in order. */
export const STEPS = ["details", "look", "money"] as const;
export type Step = (typeof STEPS)[number];

export type CreateTripDraft = {
  details: { name: string; destination: string; startDate: string; endDate: string };
  look: LookDraft;
  /** As typed. Sent once, on submit; never shown back unmasked after it is entered. */
  promptPayId: string;
};

export type FieldName = "name" | "destination" | "startDate" | "endDate" | "code" | "promptPayId";
export type FieldError = "required" | "invalid" | "beforeStart";
export type FieldErrors = Partial<Record<FieldName, FieldError>>;

const FIELD_STEP: Record<FieldName, Step> = {
  name: "details",
  destination: "details",
  startDate: "details",
  endDate: "details",
  code: "look",
  promptPayId: "money",
};

/**
 * What stops "ต่อไป" on a step. The server checks everything again (createTripInput); these checks
 * only save a round trip and point at the field.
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
  }
  return errors;
}

function fieldError(path: string): [FieldName, FieldError] | null {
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
      return null;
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
    const found = fieldError(issue.path);
    if (found && !errors[found[0]]) errors[found[0]] = found[1];
  }
  const steps = (Object.keys(errors) as FieldName[]).map((field) => STEPS.indexOf(FIELD_STEP[field]));
  const tooManyTrips = issues.some((i) => i.path === "trip" && i.code === "too_many_trips");
  return { step: STEPS[steps.length > 0 ? Math.min(...steps) : STEPS.length - 1]!, errors, tooManyTrips };
}
