// My trips (home).
import type { Strings } from "@/strings";

export const home = {
  heading: "My Trips",
  empty: "No Trips yet",
  emptyLead: "Create a Trip and invite friends from your LINE group, or tap an Invite link a friend sent you.",
  createTrip: "Create a Trip",
  /** Section headings, one per phase, in the order My Trips lists them. */
  groups: { trip: "During the Trip", "pre-trip": "Pre-trip", settling: "Settling", closed: "Closed" },
  members: "{count} {count|person|people}",
  /** The tile pill: what the viewer still owes across the Trip's Collections, or that it is all paid. */
  owes: "To pay {amount}",
  paid: "All paid",
  /** The tile pill when waiting Slips cover everything still owed. */
  waiting: "Checking Slip",
  signOut: "Sign out",
  loading: "Loading Trips…",
} as const satisfies Strings["home"];
