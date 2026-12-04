// Archive and delete a Trip (SUC-46). Only the Trip creator archives, brings back or deletes a Trip.
// Archived Trip: read-only for every Member, and the bot stays silent about it, until the Trip
// creator brings it back. Delete is the one destructive action in the app: calm words, real numbers,
// never one Member's Balance. Toasts carry no Trip name (the toast text rides in the URL).
export const tripLifecycle = {
  settings: {
    title: "เก็บหรือลบทริป",
    archive: "เก็บทริป",
    archiveHelp: "ทุกคนยังเปิดดูได้ แต่แก้ไขอะไรไม่ได้ เอากลับมาได้ทุกเมื่อ",
    unarchive: "เอาทริปกลับมา",
    unarchiveHelp: "ทุกคนจะเพิ่มและแก้ไขได้เหมือนเดิม บอทจะกลับมาตอบในกลุ่ม",
    unarchivePending: "กำลังเอากลับมา…",
    unarchiveFailed: "เอาทริปกลับมาไม่สำเร็จ ลองอีกครั้ง",
    delete: "ลบทริป",
    deleteHelp: "ลบถาวร ข้อมูลทั้งหมดของทริปนี้จะหายไป",
  },
  archive: {
    title: "เก็บทริปนี้?",
    points: [
      "ทุกคนยังเปิดดูทริปได้ แต่เพิ่มหรือแก้ไขอะไรไม่ได้",
      "บอทจะหยุดเตือนและไม่รับสลิปของทริปนี้",
      "ลิงก์ชวนเพื่อนจะใช้ไม่ได้",
      "เอาทริปกลับมาได้ทุกเมื่อ ทุกอย่างจะอยู่เหมือนเดิม",
    ],
    confirm: "เก็บทริป",
    pending: "กำลังเก็บ…",
    cancel: "ยกเลิก",
    failed: "เก็บทริปไม่สำเร็จ ลองอีกครั้ง",
  },
  delete: {
    title: "ลบทริปนี้ถาวร?",
    lead: "ลบแล้วเอากลับมาไม่ได้ สิ่งที่จะหายไป:",
    members: "สมาชิก {count} คนจะออกจากทริปนี้ (บัญชีของทุกคนยังอยู่)",
    pool: "บันทึกกองกลางทั้งหมด ตอนนี้มี {amount}",
    records: "รอบเก็บเงิน สลิป รายจ่าย และประวัติการแก้ไข",
    openBalance: "ยังมีคนที่ยอดไม่เป็น ฿0 ลบแล้วจะไม่มีบันทึกว่าใครต้องโอนให้ใครเท่าไร",
    evenBalance: "ยอดของทุกคนเป็น ฿0 แล้ว",
    lineGroup: "การผูกกลุ่ม LINE บอทจะไม่ตอบเรื่องทริปนี้อีก",
    offerTitle: "มีบันทึกเงินอยู่ เก็บทริปไว้แทนดีไหม",
    offerBody: "ทุกคนยังดูบันทึกได้ และเอากลับมาได้ทุกเมื่อ",
    offerAction: "เก็บทริปแทน",
    /** The quotes are part of the label; the Trip name is typed without them. */
    field: "พิมพ์ชื่อทริป “{name}” เพื่อยืนยัน",
    fieldHelp: "ปุ่มลบจะกดได้เมื่อชื่อตรงกัน",
    mismatch: "ชื่อยังไม่ตรงกับชื่อทริป",
    confirm: "ลบทริปถาวร",
    pending: "กำลังลบ…",
    cancel: "ยกเลิก",
    failed: "ลบไม่สำเร็จ ลองอีกครั้ง",
  },
  forbidden: "เฉพาะคนสร้างทริปทำได้",
  toast: {
    archived: "เก็บทริปแล้ว",
    unarchived: "เอาทริปกลับมาแล้ว",
    deleted: "ลบทริปแล้ว",
  },
  archived: {
    /** The pill on the Trip home hero and on the My Trips tile. */
    pill: "เก็บแล้ว",
    title: "ทริปนี้ถูกเก็บไว้",
    bodyMember: "คนสร้างทริปเก็บทริปนี้ไว้ ดูได้อย่างเดียว",
    bodyCreator: "ดูได้อย่างเดียว เอากลับมาเพื่อเพิ่มหรือแก้ไขต่อ",
    /** My Trips group heading, the last group. */
    group: "เก็บไว้",
  },
  deleted: {
    title: "ทริปนี้ไม่มีแล้ว",
    body: "คนสร้างทริปลบทริปนี้ไปแล้ว จึงไม่มีข้อมูลให้ดู",
    action: "ไปที่ทริปของฉัน",
  },
  /** Bot reply to a keyword or Slip in a group linked to an Archived Trip. No Trip name (bot rule 1). */
  bot: {
    archived: "ทริปนี้ถูกเก็บไว้แล้ว บอทจะไม่เตือนหรือรับสลิปของทริปนี้ ดูบันทึกได้ในแอป",
  },
  /** The invite link of an Archived Trip refuses like a Closed Trip's (members.join.closed*). */
  join: {
    archivedTitle: "ทริปนี้ถูกเก็บไว้",
    archivedBody: "คนสร้างทริปเก็บทริปนี้ไว้ เข้า⁠ร่วมไม่ได้",
  },
} as const;
