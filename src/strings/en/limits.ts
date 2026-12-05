// SUC-52 abuse limits: what a person sees when they write too often in one minute
// (ActionResult `rate_limited`). Plain on purpose: it says nothing about limits or numbers.
import type { Strings } from "@/strings";

export const limits = {
  tryLater: "Try again in a moment.",
} as const satisfies Strings["limits"];
