// Balance (SUC-24): one Member's Balance and where it comes from, and every Member's Balance on S16.
// Thai terms: ยอด = Balance, กองกลาง = Pool wallet, รอบเก็บเงิน = Collection, สลิป = Slip,
// เคลียร์เงิน = Settlement, ลงตัวแล้ว = a Balance of ฿0 (เคลียร์แล้ว only after Settlement).
// Balances stay in the app: never in the LINE group or a share card.
export const balance = {
  title: {
    viewer: "ยอดของฉัน",
    other: "ยอดของ{name}",
  },

  /** The sign always comes with one of these words, never colour alone. */
  word: {
    owed: "ได้คืน",
    owes: "ต้องจ่าย",
    even: "ลงตัวแล้ว",
  },

  /** Before any expense is shared, a positive Balance is only what was paid in: no sign, no "ได้คืน" (as the home row). */
  paidOnly: {
    word: "จ่ายเข้าแล้ว",
    note: "ยังไม่มีรายจ่ายให้หาร",
  },

  hero: {
    /** "จ่ายเข้า ฿10,000 − ส่วนที่ต้องหาร ฿8,920 = +฿1,080" */
    paidIn: "จ่ายเข้า",
    shares: "ส่วนที่ต้องหาร",
  },

  phase: {
    open: "ยอดเปลี่ยนได้จนจบทริป ทุกครั้งที่มีคนจ่ายเข้าหรือมีรายจ่ายที่หาร",
    settling: "ทริปจบแล้ว ยอดนี้ใช้คิดว่าใครต้องโอนให้ใครตอนเคลียร์เงิน",
    closed: "ปิดทริปแล้ว ยอดนี้แก้ไขไม่ได้",
  },

  pending: {
    title: "รอยืนยัน {amount} ยังไม่นับ",
    body: "สลิปที่ส่งแล้ว รอ{holder}เช็กเงินเข้าบัญชีแล้วกดยืนยัน พอยืนยันแล้วจะนับในยอดนี้",
  },

  list: {
    title: "ที่มาของยอด",
    poolLog: "บันทึกกองกลาง",
  },

  row: {
    payment: "จ่ายรอบที่ {number}",
    paymentSub: "เข้ากองกลาง",
    /** A confirmed payment with no Collection (a Slip sent in chat while none was open). */
    poolPayment: "โอนเข้ากองกลาง",
    poolPaymentSub: "ส่งสลิปในแชท · {date}",
    /** "อาหาร · ฿5,940 หาร 6 คน" */
    shareSub: "{category} · {total} หาร {count} คน",
    in: "จ่ายเข้า",
    out: "ส่วนที่ต้องหาร",
  },

  empty: {
    title: "ยังไม่มีรายการ",
    viewer: "พอคุณจ่ายเข้ากองกลาง หรือมีรายจ่ายที่หารกับคุณ จะขึ้นที่นี่",
    other: "พอ{name}จ่ายเข้ากองกลาง หรือมีรายจ่ายที่หารกับ{name} จะขึ้นที่นี่",
  },

  // S16 with Balances.
  summary: {
    help: "ยอดสุทธิ = จ่ายเข้า − ส่วนที่ต้องหาร · บวกคือได้คืน ลบคือต้องจ่าย",
    /** Nobody has a share yet: every figure is money paid in. */
    helpNoShares: "ยังไม่มีรายจ่ายให้หาร ยอดตอนนี้คือเงินที่แต่ละคนจ่ายเข้า",
    /** Added to `help` when some rows have no share yet. */
    helpPaidOnly: "ยอดที่ไม่มี + หรือ − คือเงินที่จ่ายเข้า ยังไม่มีรายจ่ายที่หารกับคนนั้น",
    nothingRecorded: "ยังไม่มีรายการเงิน",
    left: "ออกจากทริปแล้ว",
    pool: "เงินในกองกลาง",
    poolSub: "ยอดทุกคนรวมกันเท่ากับเงินที่เหลือในกองกลาง",
    shortfall: "เงินกองกลางขาด",
    shortfallSub: "ยอดทุกคนรวมกันติดลบเท่ากับที่ขาด",
  },
};
