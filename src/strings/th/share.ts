// Share cards (SUC-42): the "แชร์ในกลุ่ม" button's feedback, and the text of the LINE cards a person
// sends with LIFF shareTargetPicker (ui-v1 C1, C2). The cards' kicker is tp.chatKicker.
// Owner rule: a share card never shows a Balance or a Settlement transfer amount.
export const share = {
  opening: "กำลังเปิด LINE…",
  sent: "แชร์ในกลุ่มแล้ว",
  cancelled: "ยังไม่ได้แชร์ กดแชร์ได้อีกครั้ง",

  /** C1 Trip invite. */
  invite: {
    title: "{name}ชวนเข้าทริป",
    alt: "{name}ชวนเข้าทริป{trip}",
    route: "เส้นทาง",
    dates: "วันที่",
    join: "เข้าร่วมทริป",
  },

  /** C2 Collection started. */
  collectionStarted: {
    title: "เริ่มเก็บเงินรอบที่ {number}",
    alt: "{trip}: {title} · ภายใน {date}",
    altPerMember: "{trip}: {title} · คนละ {amount} · ภายใน {date}",
    perMember: "ต่อคน",
    /** When Members owe different amounts: no single amount on the card. */
    perMemberVaries: "แต่ละคนจ่ายไม่เท่ากัน กดจ่ายเลยเพื่อดูว่าคุณจ่ายเท่าไร",
    due: "ภายใน",
    total: "รวม",
    totalValue: "{amount} จาก {count} คน",
    pay: "จ่ายเลย",
  },

  /**
   * SUC-45: after a confirmation that made a Collection fully paid, when the celebration card couldn't
   * go to the group by itself (no linked group, or the month's messages are used up).
   */
  celebration: {
    title: "เก็บเงินครบแล้ว",
    body: "แชร์การ์ดนี้ในกลุ่ม LINE ให้ทุกคนรู้ ข้อความจะส่งในชื่อคุณ",
    button: "แชร์ในกลุ่ม",
  },
} as const;
