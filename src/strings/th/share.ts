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

  /** "แชร์ในกลุ่ม" on the Settling home (C6) and the Closed home (C7b). */
  inGroup: "แชร์ในกลุ่ม",

  /**
   * C6 Settlement started. Counts and the Trip's total only: no Balance, no transfer amount, no name
   * (SUC-55: with 2 Members an average or a transfer is one person's own figure).
   */
  settlementStarted: {
    title: "ทริปจบแล้ว ได้เวลาเคลียร์เงิน",
    alt: "{trip}: {title} · ใช้ไปทั้งหมด {total} · {count} รายการโอน",
    /** Under 3 Members the total is left out (group rule, M6). */
    altNoSpent: "{trip}: {title} · {count} รายการโอน",
    spent: "ใช้ไปทั้งหมด",
    transfers: "รายการโอน",
    transfersValue: "{count} รายการ",
    open: "ดูว่าต้องโอนให้ใคร",
  },

  /** C7a Settlement progress: counts only, never who is left. */
  settlementProgress: {
    title: "เคลียร์แล้ว {done} จาก {total} รายการ",
    alt: "{trip}: เคลียร์แล้ว {done} จาก {total} รายการ",
    left: "เหลือ",
    leftValue: "{left} รายการ",
    open: "ดูความคืบหน้า",
  },

  /** C7b Trip closed: in words, never "ทุกคนเหลือ ฿0" (that is a Balance row). */
  settlementClosed: {
    title: "เคลียร์ครบ ปิดทริป",
    alt: "{trip}: {title} · ใช้ไปทั้งหมด {total}",
    altNoSpent: "{trip}: {title}",
    everyone: "ทุกคนเคลียร์ครบแล้ว",
    spent: "ใช้ไปทั้งหมด",
    open: "ดูสรุปทริป",
  },

  /**
   * SUC-45: after a confirmation that made a Collection fully paid, when the celebration card couldn't
   * go to the group by itself (no linked group, or the month's messages are used up).
   */
  celebration: {
    /** One Collection fully paid; {collection} is its name ("เก็บเงินรอบที่ 2" or the custom name). */
    titleCollection: "{collection} ครบแล้ว",
    /** Every Collection paid (the card C moment). */
    titleAll: "ครบทุกรอบแล้ว",
    body: "ยังไม่ได้ส่งเข้ากลุ่ม LINE แชร์ให้ทุกคนรู้ได้เลย ข้อความจะส่งในชื่อคุณ",
    button: "แชร์ในกลุ่ม",
  },
} as const;
