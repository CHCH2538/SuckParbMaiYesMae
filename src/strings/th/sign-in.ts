// Sign in with LINE (SUC-7). Look: S01 direction C "the gang", copy set C2 (owner pick, 5 Dec 2026).
// No place names or airport codes on this screen: it is not about any one Trip.
export const signIn = {
  heading: "เข้าสู่ระบบ",
  tagline: "เรื่องเงินในทริป เราช่วยจดให้",
  /** The boarding pass (decorative). */
  passLabel: "ทริปถัดไป",
  passengerLabel: "ผู้โดยสาร",
  passengerValue: "คุณกับเพื่อน",
  lineButton: "เข้าสู่ระบบด้วย LINE",
  retryButton: "ลองอีกครั้ง",
  signingIn: "กำลังเข้าสู่ระบบ…",
  privacy: "เราเห็นแค่ชื่อและรูปโปรไฟล์ LINE ของคุณ",
  cancelled: "ยังไม่ได้เข้าสู่ระบบ",
  cancelledHelp: "กดปุ่มด้านล่างเพื่อลองอีกครั้ง",
  failed: "เข้าสู่ระบบไม่สำเร็จ",
  failedHelp: "ลองอีกครั้ง หรือเปิดทริปจากแชท LINE ของกลุ่ม",

  // "Continue as": LINE came back in a different browser from the one that started, so the person
  // checks it is their own LINE account before the session opens.
  confirmTitle: "เข้าสู่ระบบในชื่อ {name} ใช่ไหม",
  confirmBody: "เช็กก่อนว่าเป็นบัญชี LINE ของคุณ ถ้าไม่ใช่ กด “ไม่ใช่ฉัน”",
  confirmButton: "ใช่ เข้าสู่ระบบ",
  notMe: "ไม่ใช่ฉัน",

  // A fresh sign-in (SUC-48): changing where money is paid needs a LINE sign-in in the last 10 minutes.
  // The person goes through LINE and comes back to the same screen.
  fresh: {
    title: "ยืนยันกับ LINE อีกครั้ง",
    receivingAccount: "เพื่อความปลอดภัย ยืนยันตัวตนกับ LINE อีกครั้งก่อนเปลี่ยนบัญชีรับเงิน",
    myPromptPay: "เพื่อความปลอดภัย ยืนยันตัวตนกับ LINE อีกครั้งก่อนเปลี่ยนพร้อมเพย์รับเงินของคุณ",
    holderAccept: "เพื่อความปลอดภัย ยืนยันตัวตนกับ LINE อีกครั้งก่อนรับเป็นคนถือเงิน แล้วกดตกลงอีกครั้ง",
    why: "กันไม่ให้คนที่หยิบมือถือคุณไปเปลี่ยนบัญชีที่เพื่อนโอนเงินเข้า",
    button: "ยืนยันด้วย LINE",
    going: "กำลังไปที่ LINE…",
    later: "ไว้ก่อน",
  },
};
