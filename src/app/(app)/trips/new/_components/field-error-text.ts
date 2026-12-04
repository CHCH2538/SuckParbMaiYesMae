import type { Strings } from "@/strings";
import { isRoundField, type FieldError, type FieldErrors, type FieldName } from "./create-trip-steps";

/** The message under a field: says the fix (design system Field). */
export function fieldErrorText(t: Strings["createTrip"]["errors"], errors: FieldErrors, field: FieldName): string | undefined {
  const error: FieldError | undefined = errors[field];
  if (!error) return undefined;
  if (isRoundField(field)) {
    const messages: Readonly<Record<string, string>> = field.endsWith(".amount") ? t.roundAmount : t.roundDue;
    return messages[error] ?? messages.invalid;
  }
  switch (field) {
    case "endDate":
      return error === "beforeStart" ? t.beforeStart : t.endDate;
    case "code":
      return t.code;
    case "promptPayId":
      return error === "required" ? t.promptPayRequired : t.promptPayInvalid;
    default:
      return t[field];
  }
}
