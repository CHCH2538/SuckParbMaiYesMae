// Share cards (SUC-42): the "แชร์ในกลุ่ม" button's feedback, and the text of the LINE cards a person
// sends with LIFF shareTargetPicker (ui-v1 C1, C2). The cards' kicker is tp.chatKicker.
// Owner rule: a share card never shows a Balance or a Settlement transfer amount.
import type { Strings } from "@/strings";

export const share = {
  opening: "Opening LINE…",
  sent: "Shared in group",
  cancelled: "Not shared. Tap Share to try again.",

  /** C1 Trip invite. */
  invite: {
    title: "{name} invited you",
    alt: "{name} invited you to {trip}",
    route: "Route",
    dates: "Dates",
    join: "Join the Trip",
  },

  /** C2 Collection started. */
  collectionStarted: {
    title: "Collection {number} is open",
    alt: "{trip}: {title} · Due {date}",
    altPerMember: "{trip}: {title} · {amount} each · Due {date}",
    perMember: "Per person",
    /** When Members owe different amounts: no single amount on the card. */
    perMemberVaries: "Amounts differ. Tap Pay now to see yours.",
    due: "Due",
    total: "Total",
    totalValue: "{amount} from {count} {count|person|people}",
    pay: "Pay now",
  },

  /** "Share in group" on the Settling home (C6) and the Closed home (C7b). */
  inGroup: "Share in group",

  /**
   * C6 Settlement started. Counts and the Trip's total only: no Balance, no transfer amount, no name
   * (SUC-55: with 2 Members an average or a transfer is one person's own figure).
   */
  settlementStarted: {
    title: "The Trip's over. Time to settle up",
    alt: "{trip}: {title} · Spent {total} · {count} {count|transfer|transfers}",
    /** Under 3 Members the total is left out (group rule, M6). */
    altNoSpent: "{trip}: {title} · {count} {count|transfer|transfers}",
    spent: "Spent in total",
    transfers: "Transfers",
    transfersValue: "{count} {count|transfer|transfers}",
    open: "See who pays whom",
  },

  /** C7a Settlement progress: counts only, never who is left. */
  settlementProgress: {
    title: "{done} of {total} {total|transfer|transfers} settled",
    alt: "{trip}: {done} of {total} {total|transfer|transfers} settled",
    left: "Left",
    leftValue: "{left} {left|transfer|transfers}",
    open: "See progress",
  },

  /** C7b Trip closed: in words, never "everyone has 0 left" (that is a Balance row). */
  settlementClosed: {
    title: "All settled. Trip closed",
    alt: "{trip}: {title} · Spent {total}",
    altNoSpent: "{trip}: {title}",
    everyone: "Everyone's settled up",
    spent: "Spent in total",
    open: "See the Trip summary",
  },

  /**
   * SUC-45: after a confirmation that made a Collection fully paid, when the celebration card couldn't
   * go to the group by itself (no linked group, or the month's messages are used up).
   */
  celebration: {
    /** One Collection fully paid; {collection} is its name ("เก็บเงินรอบที่ 2" or the custom name). */
    titleCollection: "{collection} is fully paid",
    /** Every Collection paid (the card C moment). */
    titleAll: "Every Collection paid",
    body: "It hasn't gone to the LINE group yet. Share it so everyone knows. It's sent in your name.",
    button: "Share in group",
  },
} as const satisfies Strings["share"];
