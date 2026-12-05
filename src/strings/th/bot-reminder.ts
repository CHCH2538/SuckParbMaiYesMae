// C3 payment reminder (SUC-37, ui-v1 C3): the one message the bot pushes, into the Trip's linked LINE
// group 3 days and 1 day before a Collection's due date, while someone is unpaid. The kicker is bot.kicker.
// Group rule: never a Balance and never one Member's amount. The amount per person shows only when
// every Member owes the same. Unpaid names are listed plainly: no red label, no @mention.
export const botReminder = {
  /** Title by days left. The server only sends 3 and 1; the others keep the card honest if that changes. */
  titleDays: "อีก {days} วันครบกำหนด",
  titleTomorrow: "พรุ่งนี้ครบกำหนด",
  titleToday: "วันนี้ครบกำหนด",
  /** Under the title: the Collection's default name and the due date. */
  lead: "{collection} · ภายใน {date}",
  paidCount: "จ่ายแล้ว {paid} จาก {count} คน",
  unpaid: "ยังไม่จ่าย · {count} คน",
  /** After the first names of a long list. */
  more: "และอีก {count} คน",
  perMember: "คนละ",
  /** When Members owe different amounts: no amount on the card. Same words as the C2 share card. */
  perMemberVaries: "แต่ละคนจ่ายไม่เท่ากัน กดจ่ายเลยเพื่อดูว่าคุณจ่ายเท่าไร",
  pay: "จ่ายเลย",
  alt: "{trip}: {title} · {collection} ภายใน {date} · {paid} · ยังไม่จ่าย {names}",
  /** When the card names nobody (one Member owes, SUC-55): no unpaid list. */
  altNoNames: "{trip}: {title} · {collection} ภายใน {date} · {paid}",
  altPerMember: "{trip}: {title} · {collection} ภายใน {date} · คนละ {amount} · {paid} · ยังไม่จ่าย {names}",
} as const;
