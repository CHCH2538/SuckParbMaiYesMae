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
