// Itinerary (SUC-19): the day-by-day list, the add and edit sheet, the delete step.
// Thai terms: กำหนดการ (Itinerary, and one item in it), คนสร้างทริป (Trip creator), วันที่ 1 (the Trip's first day).
export const itinerary = {
  title: "กำหนดการ",
  /** Short weekday names, Sunday first, as Date.getUTCDay() counts. */
  weekdays: ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."],
  /** A Trip day's heading: "วันที่ 1 · ส. 15 ม.ค.". */
  day: "วันที่ {number} · {weekday} {date}",
  /** An item whose date is no longer inside the Trip's dates (the dates changed after it was added). */
  offTrip: "{weekday} {date} · นอกวันทริป",
  today: "วันนี้",
  /** Under the screen title: "5 วัน · 12 รายการ". */
  meta: "{days} วัน · {count} รายการ",
  /** During the Trip, a link down to today's day. */
  jumpToday: "ไปที่วันนี้",
  /** A day with nothing on it. */
  emptyDay: "ยังไม่มีแผน",
  /** For screen readers, in place of the dash on an item without a time. */
  noTime: "ไม่ระบุเวลา",

  empty: {
    title: "ยังไม่มีกำหนดการ",
    creator: "ใส่แผนของแต่ละวันไว้ ทุกคนในทริปจะเห็นที่นี่",
    member: "พอคนสร้างทริปใส่แผนแล้ว จะเห็นที่นี่",
    addFirst: "เพิ่มกำหนดการแรก",
  },

  add: "เพิ่มกำหนดการ",
  /** The small link on each day's heading; screen readers also hear the day. */
  addToDay: "เพิ่ม",
  addToDayLabel: "เพิ่มกำหนดการใน{day}",
  edit: "แก้ไข {title}",
  map: "เปิดแผนที่",
  /** Read after the map button's words: the link leaves the app. */
  mapLabel: "เปิดแผนที่ของ {title} นอกแอป",

  reorder: {
    toggle: "จัดลำดับ",
    help: "กดลูกศรเพื่อย้าย รายการที่มีเวลาจะเรียงตามเวลาเอง",
    up: "ย้าย {title} ขึ้น",
    down: "ย้าย {title} ลง",
    /** Announced after a move: "ย้าย เช็กอิน แล้ว · ลำดับที่ 2 จาก 3". */
    moved: "ย้าย {title} แล้ว · ลำดับที่ {position} จาก {count}",
    failed: "ย้ายไม่สำเร็จ ลองอีกครั้ง",
  },

  /** One generic line for `failed`. */
  failed: "บันทึกไม่สำเร็จ ลองอีกครั้ง",
  forbidden: "เฉพาะคนสร้างทริปแก้กำหนดการได้",

  form: {
    titleNew: "เพิ่มกำหนดการ",
    titleEdit: "แก้ไขกำหนดการ",
    dateLabel: "วันไหน",
    timeLabel: "เวลา (ไม่ใส่ก็ได้)",
    timeHelp: "ไม่ใส่เวลา รายการจะอยู่ท้ายวัน",
    clearTime: "ล้างเวลา",
    titleLabel: "ทำอะไร",
    titlePlaceholder: "เช่น อาหารเช้าที่โรงแรม",
    noteLabel: "รายละเอียด (ไม่ใส่ก็ได้)",
    notePlaceholder: "เช่น เจอกันที่ล็อบบี้",
    mapLabel: "ลิงก์แผนที่ (ไม่ใส่ก็ได้)",
    mapHelp: "วางลิงก์จากแอปแผนที่ ขึ้นต้นด้วย https://",
    footnote: "ทุกคนในทริปเห็นกำหนดการนี้",
    submitNew: "เพิ่มกำหนดการ",
    submitEdit: "บันทึกการแก้ไข",
    saving: "กำลังบันทึก…",
    delete: "ลบรายการนี้",
    close: "ปิด",
    errorSummary: "แก้ {count} ช่องก่อนบันทึก",
    issues: {
      date: {
        required: "เลือกวัน",
        out_of_range: "เลือกวันที่อยู่ในช่วงทริป",
      },
      time: {
        invalid: "ใส่เวลาแบบ 09:30",
      },
      title: {
        required: "ใส่ว่าทำอะไร",
        too_long: "ยาวไป ใช้ไม่เกิน 80 ตัวอักษร",
      },
      note: {
        too_long: "รายละเอียดยาวไป ใช้ไม่เกิน 300 ตัวอักษร",
      },
      mapUrl: {
        invalid: "ใช้ลิงก์ที่ขึ้นต้นด้วย https:// หรือ http://",
        too_long: "ลิงก์ยาวไป",
      },
      other: "เช็กช่องนี้อีกครั้ง",
    },
  },

  delete: {
    title: "ลบ “{title}”?",
    body: "ทุกคนในทริปจะไม่เห็นรายการนี้อีก ลบแล้วเอาคืนไม่ได้",
    cancel: "ยกเลิก",
    confirm: "ลบรายการ",
    deleting: "กำลังลบ…",
    failed: "ลบไม่สำเร็จ ลองอีกครั้ง",
    close: "ปิด",
  },
};
