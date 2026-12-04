// Every piece of UI text lives here. English (SUC-30) adds en.ts with the same shape.
// Content rules: docs/design/system/README.md (casual Thai, no ครับ/ค่ะ, glossary terms).
// `{name}` placeholders are filled with format() from "@/strings".
export const th = {
  app: {
    name: "ทริปป่วน",
    tagline: "เก็บเงินก่อนเที่ยว จดรายจ่ายระหว่างทาง เคลียร์เงินตอนจบ",
  },
  home: {
    heading: "ทริปของฉัน",
    empty: "ยังไม่มีทริป",
  },
  // Design system components (src/components/tp).
  tp: {
    back: "ย้อนกลับ",
    close: "ปิด",
    busy: "รอสักครู่…",
    steps: "ขั้นที่ {current} จาก {total}",
    paid: "จ่ายแล้ว",
    unpaid: "ยังไม่จ่าย",
    tripMenu: "เมนูทริป",
    pendingCount: "{count} รายการรออนุมัติ",
    addTrip: "สร้างทริป",
    progress: "{value}%",
    reasonFrom: "เหตุผลจาก{name} (คนถือเงิน)",
    chatKicker: "ทริปป่วน · {trip}",
    qrLabel: "QR พร้อมเพย์",
    offline: {
      title: "เชื่อมต่อไม่ได้",
      body: "เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง",
      retry: "ลองอีกครั้ง",
      retrying: "กำลังลองใหม่…",
    },
  },
} as const;
