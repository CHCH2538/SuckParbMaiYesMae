// A fresh LINE sign-in before a risky step (SUC-48 change the receiving account; SUC-54 delete my account).
// Shown when the last sign-in is older than 10 minutes; LINE brings the person back to the same screen.
export const reauth = {
  title: "ยืนยันว่าเป็นคุณก่อน",
  /** Why, per step. One short line each. */
  reason: {
    promptpay: "สมาชิกทุกคนโอนเงินเข้าบัญชีนี้ เลยต้องเข้าสู่ระบบด้วย LINE อีกครั้งก่อนเปลี่ยน",
    /** /account/promptpay: the person's own PromptPay, paid into at the Settlement. */
    myPromptPay: "เพื่อนโอนเงินเข้าพร้อมเพย์นี้ตอนเคลียร์เงิน เลยต้องเข้าสู่ระบบด้วย LINE อีกครั้งก่อนเปลี่ยน",
    deleteAccount: "ลบบัญชีแล้วย้อนกลับไม่ได้ เลยต้องเข้าสู่ระบบด้วย LINE อีกครั้งก่อน",
  },
  button: "เข้าสู่ระบบด้วย LINE อีกครั้ง",
  busy: "กำลังไปที่ LINE…",
  comeBack: "เสร็จแล้วจะกลับมาที่หน้านี้",
  cancel: "ยกเลิก",
  /** Back from LINE without a sign-in: they backed out (information), or LINE failed (an error). */
  cancelled: { title: "ยังไม่ได้ยืนยัน", body: "กดปุ่มด้านล่างเพื่อเข้าสู่ระบบอีกครั้ง" },
  failed: { title: "ยังไม่ได้ยืนยัน", body: "เข้าสู่ระบบ LINE ไม่สำเร็จ ลองอีกครั้ง" },
  /** Back from LINE, signed in: the banner over the form. */
  done: {
    promptpay: "ยืนยันแล้ว เปลี่ยนได้ภายใน 10 นาที",
    myPromptPay: "ยืนยันแล้ว เปลี่ยนได้ภายใน 10 นาที",
    deleteAccount: "ยืนยันแล้ว ลบบัญชีได้ภายใน 10 นาที",
  },
} as const;
