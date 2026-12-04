// Pool log (SUC-14): every movement into and out of the Pool wallet (S12), and the change history.
// Thai terms: บันทึกกองกลาง (Pool log), กองกลาง (Pool wallet), รอบเก็บเงิน (Collection), คนถือเงิน (Money holder).
export const poolLog = {
  title: "บันทึกกองกลาง",
  viewer: "{name} (ฉัน)",

  totals: {
    in: "เข้า",
    out: "ออก",
    left: "เหลือ",
    shortfall: "ขาด",
  },
  historyLink: "ประวัติการแก้ไข",

  search: {
    label: "ค้นหาในบันทึกกองกลาง",
    placeholder: "ชื่อสมาชิกหรือรอบเก็บเงิน",
    submit: "ค้นหา",
    clear: "ล้างคำค้น",
  },

  filters: {
    label: "ตัวกรอง",
    /** The accessible name of a chip that is on: "สมาชิก: นุ่น เปลี่ยนตัวกรอง". */
    chosen: "{filter}: {value} เปลี่ยนตัวกรอง",
    member: { chip: "สมาชิก", title: "กรองตามสมาชิกที่จ่าย", all: "ทุกคน" },
    collection: { chip: "รอบเก็บเงิน", title: "กรองตามรอบเก็บเงิน", all: "ทุกรอบ" },
    date: { chip: "วันที่", title: "กรองตามวันที่", all: "ทุกวัน" },
  },

  match: {
    count: "{count} รายการ",
    in: "เข้า {amount}",
    out: "ออก {amount}",
    none: "ไม่พบรายการ",
    clear: "ล้างตัวกรอง",
  },

  empty: {
    title: "ยังไม่มีเงินเข้าออก",
    body: "เมื่อคนถือเงินยืนยันการจ่ายรอบเก็บเงิน จะขึ้นที่นี่",
  },
  noMatch: {
    title: "ไม่พบรายการที่ตรงกัน",
    titleSearch: "ไม่พบ “{q}”",
    body: "ลองล้างตัวกรองหรือเปลี่ยนคำค้น",
    clear: "ล้างตัวกรอง",
  },
  more: "ดูเพิ่ม",

  row: {
    payment: "{name} จ่ายรอบที่ {number}",
    slip: "{name}ยืนยันสลิป",
    manual: "{name}บันทึกเอง",
    edited: "แก้ไขแล้ว",
    in: "เงินเข้า",
    out: "เงินออก",
  },
  method: {
    transfer: "โอน",
    cash: "เงินสด",
  },

  recent: {
    title: "บันทึกกองกลางล่าสุด",
    all: "ดูทั้งหมด",
    empty: "ยังไม่มีเงินเข้าออก",
  },

  history: {
    title: "ประวัติการแก้ไข",
    note: "ทุกการเพิ่ม แก้ไข และลบรายการเงินในทริปนี้ ทุกคนเห็นเหมือนกัน และแก้ไขหรือลบไม่ได้",
    only: "เฉพาะ: {subject}",
    showAll: "ดูทั้งหมด",
    empty: {
      title: "ยังไม่มีการเปลี่ยนแปลง",
      body: "เมื่อมีคนเพิ่ม แก้ไข หรือลบรายการเงิน จะขึ้นที่นี่",
    },
    more: "ดูเพิ่ม",
    deleted: "ลบแล้ว",
    collection: "เก็บเงินรอบที่ {number}",
    payment: {
      createSlip: "{actor} ยืนยันสลิปของ{member}",
      createManual: "{actor} บันทึกการจ่ายของ{member}",
      edit: "{actor} แก้ไขการจ่ายของ{member}",
      delete: "{actor} ลบการจ่ายของ{member}",
      subject: "การจ่ายของ{member} · {collection}",
    },
    collectionChange: {
      create: "{actor} เริ่ม{collection}",
      edit: "{actor} แก้ไข{collection}",
      delete: "{actor} ลบ{collection}",
    },
    fields: {
      amount: "ยอด",
      amountPerMember: "ยอดต่อคน",
      memberAmount: "ยอดของ{name}",
      receivedDate: "วันที่ได้รับ",
      dueDate: "ครบกำหนด",
      method: "จ่ายโดย",
      name: "ชื่อรอบ",
      note: "หมายเหตุ",
    },
    blank: "ว่าง",
    /** Screen reader sentences: the strike-through and the arrow are hidden from them. */
    sr: {
      edit: "{field} จาก {before} เป็น {after}",
      delete: "{field} ก่อนลบ {value}",
    },
    reasonFrom: "เหตุผลจาก{name}",
    /** Who made a change, when that Member has since been removed from the Trip. */
    formerMember: "สมาชิกที่ออกจากทริปแล้ว",
  },
} as const;
