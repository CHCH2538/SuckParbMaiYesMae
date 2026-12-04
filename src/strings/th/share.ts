// Share cards (SUC-42): the "แชร์ในกลุ่ม" button's feedback, and the text of the LINE cards a person
// sends with LIFF shareTargetPicker (ui-v1 C1, C2). The cards' kicker is tp.chatKicker.
// Owner rule: a share card never shows a Balance or a Settlement transfer amount.
export const share = {
  opening: "กำลังเปิด LINE…",
  sent: "ส่งเข้ากลุ่มแล้ว",
  cancelled: "ยังไม่ได้แชร์ กดแชร์ได้อีกครั้ง",

  /** C1 Trip invite. */
  invite: {
    title: "{name}ชวนเข้าทริป",
    alt: "{name}ชวนเข้าทริป {trip}",
    route: "เส้นทาง",
    dates: "วันที่",
    join: "เข้าร่วมทริป",
  },

  /** C2 Collection started. */
  collectionStarted: {
    title: "เริ่มเก็บเงินรอบที่ {number}",
    alt: "{trip}: {title} · ครบกำหนด {date}",
    altPerMember: "{trip}: {title} · คนละ {amount} · ครบกำหนด {date}",
    perMember: "ต่อคน",
    /** When Members owe different amounts: no single amount on the card. */
    perMemberVaries: "ยอดแต่ละคนไม่เท่ากัน กดจ่ายเลยเพื่อดูยอดของคุณ",
    due: "ครบกำหนด",
    total: "รวม",
    totalValue: "{amount} จาก {count} คน",
    pay: "จ่ายเลย",
  },
} as const;
