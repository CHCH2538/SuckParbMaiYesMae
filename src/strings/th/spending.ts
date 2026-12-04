// Spending charts on the Trip home (SUC-25, ui-v1 S06b cats/days/numbers/long). Approved Pool expenses
// only, the same total as "ใช้ไป" in the hero. Thai terms: รายจ่าย (Pool expense), หมวด (category),
// บันทึกกองกลาง (Pool log). The folded row is "อีก n หมวด", never "อื่นๆ": that is a real category.
export const spending = {
  title: "ใช้ไปกับอะไร",
  /** The section head link: the Pool log, money out only. Screen readers hear the title after it. */
  poolLog: "ดูรายการ",
  empty: "ยังไม่มีรายจ่าย พอบันทึกรายการแรก จะเห็นว่าใช้ไปกับหมวดไหน วันไหนเท่าไร",

  view: {
    label: "ดูแบบ",
    category: "หมวด",
    day: "รายวัน",
    /** A toggle: on, the chart becomes a table with the same numbers. */
    numbers: "ดูเป็นตัวเลข",
  },

  summary: {
    category: "{count} หมวด · รวม {total} · กดหมวดเพื่อดูรายการ",
    day: "{sofar} วันแรกจาก {days} วัน · รวม {total}",
  },

  category: {
    /** After the visible "58%". */
    shareSr: " ของที่ใช้ไป",
    more: "อีก {count} หมวด",
    /** After the folded names: the row opens the table, which lists every category. */
    moreSr: " กดเพื่อดูทุกหมวดเป็นตัวเลข",
  },

  day: {
    today: "วันนี้",
    future: "ยังไม่ถึง",
    /** The whole chart is one image to screen readers; this is its name. */
    chartLabel: "ใช้ไปรายวัน {dates}: {series}",
    pointPast: "{date} {amount}",
    pointToday: "{date} (วันนี้) {amount}",
    pointFuture: "{date} ยังไม่ถึง",
    chartAverage: "เฉลี่ยวันละ {amount} จาก {count} วันแรก",
    /** The key under the chart names the dashed line in words. */
    averageKey: "เส้นประ: เฉลี่ยวันละ {amount} ({count} วันแรก)",
    /** Long Trips print no number on each column, so the key gives the highest day. */
    highest: "ใช้มากสุด {date} {amount}",
    /** Pool expenses dated before the Trip's first day are counted in the total, not drawn as a column. */
    beforeTrip: "ก่อนเริ่มทริปใช้ไป {amount} รวมอยู่ในยอดรวมแล้ว",
  },

  table: {
    categoryCaption: "ใช้ไปแยกตามหมวด ทุกหมวด",
    dayCaption: "ใช้ไปรายวัน",
    category: "หมวด",
    day: "วัน",
    spent: "ใช้ไป",
    share: "%",
    categoryTotal: "รวม {count} หมวด",
    beforeTrip: "ก่อนเริ่มทริป",
    dayTotal: "รวม {count} วันแรก",
    /** With expenses before the Trip: the total is not only the days listed. */
    totalAll: "รวมทั้งหมด",
    average: "เฉลี่ยต่อวัน",
  },
} as const;
