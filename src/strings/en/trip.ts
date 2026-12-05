// One Trip's pages.
import type { Strings } from "@/strings";

export const trip = {
  phase: { "pre-trip": "Pre-trip", trip: "During the Trip", settling: "Settling", closed: "Closed" },
  back: "My Trips",
  members: "Members",
  // S17 Trip settings (Trip creator only). This ticket edits the look; the Money holder is SUC-9.
  settings: {
    title: "Trip settings",
    look: "Trip look",
    save: "Save",
    saving: "Saving…",
    failed: "Couldn't save",
    failedBody: "Try again. Your picks are still here.",
  },
} as const satisfies Strings["trip"];
