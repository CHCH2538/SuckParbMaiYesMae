import { parseBaht } from "@/domain/money";
import { parsePromptPayId } from "@/domain/promptpay-id";
import { isTripCode } from "@/domain/trip-code";
import type { ActionIssue } from "@/lib/action-result";
import type { LookDraft } from "../../_components/look-draft";

/** The three Create trip steps (S03), in order. */
export const STEPS = ["details", "look", "money"] as const;
export type Step = (typeof STEPS)[number];

/** A Collection planned on the money step: baht per person as typed, and a due date. */
export type CollectionDraft = { key: number; amount: string; dueDate: string };

export type CreateTripDraft = {
  details: { name: string; destination: string; startDate: string; endDate: string };
  look: LookDraft;
  /** As typed. Sent once, on submit; never shown back unmasked after it is entered. */
  promptPayId: string;
  /** Saved as Collections "เก็บเงินรอบที่ 1, 2…". May be empty. */
  collections: CollectionDraft[];
};

/** A collection's field, by its position: the server reports `collections.<index>.amount`. */
export type CollectionFieldName = `collections.${number}.amount` | `collections.${number}.dueDate`;
export type FieldName = "name" | "destination" | "startDate" | "endDate" | "code" | "promptPayId" | CollectionFieldName;
export type FieldError = "required" | "invalid" | "beforeStart" | "too_small" | "past";
export type FieldErrors = Partial<Record<FieldName, FieldError>>;

const FIELD_STEP: Record<Exclude<FieldName, CollectionFieldName>, Step> = {
  name: "details",
  destination: "details",
  startDate: "details",
  endDate: "details",
  code: "look",
  promptPayId: "money",
};

export const isCollectionField = (field: FieldName): field is CollectionFieldName => field.startsWith("collections.");
const stepOf = (field: FieldName): Step => (isCollectionField(field) ? "money" : FIELD_STEP[field]);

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
    draft.collections.forEach((collection, index) => {
      const satang = collection.amount.trim() ? parseBaht(collection.amount) : undefined;
      if (satang === undefined) errors[`collections.${index}.amount`] = "required";
      else if (satang === null) errors[`collections.${index}.amount`] = "invalid";
      else if (satang === 0) errors[`collections.${index}.amount`] = "too_small";
      if (!collection.dueDate) errors[`collections.${index}.dueDate`] = "required";
    });
  }
  return errors;
}

const COLLECTION_PATH = /^collections\.\d+\.(amount|dueDate)$/;
const COLLECTION_CODES: readonly string[] = ["required", "invalid", "too_small", "past"];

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
      if (!COLLECTION_PATH.test(path)) return null;
      return [path as CollectionFieldName, COLLECTION_CODES.includes(code) ? (code as FieldError) : "invalid"];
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
