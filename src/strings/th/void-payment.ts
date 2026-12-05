// SUC-56 M5: the Money holder voids a payment recorded by hand (saved twice, or money that never came).
// The row stays, struck through, and counts nowhere. {actor} may carry "(ฉัน)", so a space follows it.
export const voidPayment = {
  /** A voided payment's Pool log row, after its second line, and its Change history pill. */
  voided: "ยกเลิกแล้ว",

  /** The sheet a voidable Pool log row opens, for the Money holder. Title: the row's own title. */
  sheet: {
    /** "฿1,000 · เงินสด · ได้รับ 1 ม.ค.". */
    received: "ได้รับ {date}",
    body: "ถ้าบันทึกซ้ำหรือเงินไม่ได้เข้าจริง ยกเลิกได้ รายการนี้จะไม่นับในกองกลางและยอดของ{name}อีก แต่ยังเห็นในบันทึกกองกลางกับประวัติการแก้ไข",
    reasonLabel: "เหตุผล (ไม่ใส่ก็ได้)",
    reasonTooBig: "เหตุผลยาวไป ใช้ไม่เกิน 200 ตัวอักษร",
    confirm: "ยกเลิกรายการนี้",
    cancelling: "กำลังยกเลิก…",
    collection: "ดูรอบเก็บเงิน",
    close: "ปิด",
    /** Voided already, or the Money holder changed, after the sheet opened. */
    forbidden: "ยกเลิกรายการนี้ไม่ได้แล้ว",
    /** The Settlement started after the sheet opened. */
    settling: "ตอนนี้กำลังเคลียร์เงินอยู่ ยกเลิกรายการไม่ได้แล้ว",
    failed: "ยกเลิกไม่สำเร็จ ลองอีกครั้ง",
  },

  /** One-time toast on the Pool log after a void. */
  toast: "ยกเลิกรายการแล้ว",

  history: {
    title: "{actor} ยกเลิกการจ่ายของ{member}",
    /** For screen readers: what the voided field was. */
    sr: "{field} ที่ยกเลิก {value}",
  },
};
