// Every piece of UI text lives here. English (SUC-30) adds en.ts with the same shape.
// Content rules: docs/design/system/README.md (casual Thai, no ครับ/ค่ะ, glossary terms).
export const th = {
  app: {
    name: "ทริปป่วน",
    tagline: "เก็บเงินก่อนเที่ยว จดรายจ่ายระหว่างทาง เคลียร์เงินตอนจบ",
  },
  home: {
    heading: "ทริปของฉัน",
    empty: "ยังไม่มีทริป",
  },
} as const;
