// "ผูกกลุ่ม LINE" (SUC-16): the Trip creator links the Trip's LINE group chat to the bot.
// From the in-app panel in docs/design/bot-replies-v1.html (SUC-36, section E).
export const lineGroup = {
  title: "ผูกกลุ่ม LINE",
  row: "กลุ่ม LINE",
  linked: "ผูกแล้ว",
  notLinked: "ยังไม่ได้ผูก",
  lead: "ให้บอททริปป่วนช่วยในกลุ่มแชทของทริป: เตือนก่อนครบกำหนด รับสลิป และตอบเรื่องกองกลาง",
  step1: "เพิ่มทริปป่วนเข้ากลุ่ม",
  step1Body: "ในกลุ่ม LINE ของทริป กดเชิญ แล้วเลือก ทริปป่วน",
  step2: "พิมพ์ข้อความนี้ในกลุ่ม",
  step2Body: "รหัสใช้ได้ครั้งเดียว ภายใน 10 นาที",
  message: "ข้อความที่ต้องพิมพ์",
  command: "ผูกทริป {code}",
  expires: "ใช้ได้ถึง {time} น.",
  getCode: "ขอรหัส",
  newCode: "ขอรหัสใหม่",
  copy: "คัดลอก",
  copied: "คัดลอกแล้ว",
  linkedBody: "กลุ่มแชทของทริปนี้ผูกกับบอทแล้ว ถ้าจะเปลี่ยนกลุ่ม ขอรหัสใหม่แล้วพิมพ์ในกลุ่มใหม่",
  groupSees: "ทุกคนในกลุ่มที่ผูกไว้ พิมพ์ “แอป” แล้วจะเห็นชื่อทริป จำนวนสมาชิก และชื่อคนถือเงิน",
  unlink: "เลิกผูก",
  unlinked: "เลิกผูกกลุ่มแล้ว",
  errors: {
    forbidden: "เฉพาะคนสร้างทริปผูกกลุ่มได้",
    failed: "ทำไม่สำเร็จ ลองอีกครั้ง",
  },
};
