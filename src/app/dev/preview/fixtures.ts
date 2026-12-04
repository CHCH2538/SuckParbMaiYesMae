// Sample content for the design system preview only (dev tool, never shipped as app copy).
// Real screens take their text from src/strings/th.ts.

export const TRIP = { name: "โตเกียว 5 วัน", route: "BKK → HND", dates: "3–7 เม.ย.", members: 6 };

export const MEMBERS = ["ต้น", "กาย", "นุ่น", "มิ้นท์", "บอม", "แพร"] as const;

export const QUICK_PICKS = [
  { id: "missing", label: "ยังไม่เห็นเงินเข้า", text: "ยังไม่เห็นเงินเข้าบัญชีแพร เช็กในแอปธนาคารว่าโอนสำเร็จแล้วส่งสลิปใหม่ได้เลย" },
  { id: "amount", label: "ยอดไม่ตรง", text: "ยอดที่เข้าบัญชีไม่ตรงกับ ฿10,000 ที่ต้องจ่ายรอบนี้ โอนส่วนที่ขาดแล้วส่งสลิปใหม่ได้เลย" },
  { id: "account", label: "โอนผิดบัญชี", text: "ชื่อบัญชีคนรับในสลิปไม่ใช่แพร เช็กว่าโอนถูกบัญชีแล้วส่งสลิปใหม่ได้เลย" },
  { id: "blurry", label: "รูปไม่ชัด", text: "รูปสลิปไม่ชัด อ่านยอดกับชื่อคนรับไม่ได้ ส่งรูปสลิปตัวเต็มมาใหม่ได้เลย" },
] as const;

/** A sample QR pattern (not a real PromptPay code): finder squares plus seeded noise, as in ui-v1. */
export function sampleQrSvg(seed = 3): string {
  const n = 25;
  let s = seed * 7919 + 13;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const finder = (x: number, y: number) =>
    `<rect x="${x}" y="${y}" width="7" height="7"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16);
  let cells = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (!inFinder(x, y) && r() > 0.52) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 27 27" shape-rendering="crispEdges" fill="#0A0F2C"><rect x="-1" y="-1" width="27" height="27" fill="#fff"/>${cells}${finder(0, 0)}${finder(18, 0)}${finder(0, 18)}</svg>`;
}
