// Design system components (src/components/tp, SUC-34).
import type { Strings } from "@/strings";

export const tp = {
  back: "Back",
  close: "Close",
  busy: "One moment…",
  steps: "Step {current} of {total}",
  paid: "Paid",
  unpaid: "Not paid",
  tripMenu: "Trip menu",
  pendingCount: "{count} {count|item|items} to approve",
  addTrip: "Create a Trip",
  progress: "{value}%",
  reasonFrom: "Reason from {name} (Money holder)",
  chatKicker: "Trip Puan · {trip}",
  qrLabel: "PromptPay QR",
  offline: {
    title: "Can't connect",
    body: "Check your internet, then try again.",
    retry: "Try again",
    retrying: "Trying again…",
  },
} as const satisfies Strings["tp"];
