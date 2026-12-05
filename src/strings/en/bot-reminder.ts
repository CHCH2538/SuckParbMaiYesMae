// C3 payment reminder (SUC-37, ui-v1 C3): the one message the bot pushes, into the Trip's linked LINE
// group 3 days and 1 day before a Collection's due date, while someone is unpaid. The kicker is bot.kicker.
// Group rule: never a Balance and never one Member's amount. The amount per person shows only when
// every Member owes the same. Unpaid names are listed plainly: no red label, no @mention.
import type { Strings } from "@/strings";

export const botReminder = {
  /** Title by days left. The server only sends 3 and 1; the others keep the card honest if that changes. */
  titleDays: "Due in {days} {days|day|days}",
  titleTomorrow: "Due tomorrow",
  titleToday: "Due today",
  /** Under the title: the Collection's default name and the due date. */
  lead: "{collection} · Due {date}",
  paidCount: "{paid} of {count} {count|person|people} paid",
  unpaid: "Not paid yet · {count} {count|person|people}",
  /** After the first names of a long list. */
  more: "and {count} more",
  perMember: "Per person",
  /** When Members owe different amounts: no amount on the card. Same words as the C2 share card. */
  perMemberVaries: "Amounts differ. Tap Pay now to see yours.",
  pay: "Pay now",
  alt: "{trip}: {title} · {collection}, due {date} · {paid} · Not paid yet: {names}",
  /** When the card names nobody (one Member owes, SUC-55): no unpaid list. */
  altNoNames: "{trip}: {title} · {collection}, due {date} · {paid}",
  altPerMember: "{trip}: {title} · {collection}, due {date} · {amount} each · {paid} · Not paid yet: {names}",
} as const satisfies Strings["botReminder"];
