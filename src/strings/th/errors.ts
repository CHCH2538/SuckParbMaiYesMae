// State screens shared by every route (ui-v1 S19 and S20): not found, error or offline, loading.
// Retry and its busy label come from tp.offline, so the S20 button reads the same everywhere.
export const errors = {
  // Screen readers hear this while a screen's skeleton shows.
  loading: "กำลังโหลด…",
  toMyTrips: "ไปที่ทริปของฉัน",
  // S19 bad link: a mistyped or broken URL anywhere in the app.
  notFound: {
    title: "ไม่พบหน้านี้",
    body: "ลิงก์อาจพิมพ์ผิดหรือไม่ครบ",
  },
  // S19 inside a Trip: the Trip or its page is gone, or the person isn't a Member. Never names the Trip.
  tripNotFound: {
    title: "เปิดหน้านี้ไม่ได้",
    body: "ลิงก์อาจผิดหรือถูกลบไปแล้ว ถ้ายังไม่ได้เป็นสมาชิกทริปนี้ ขอลิงก์เชิญจากเพื่อนในทริป",
  },
  // S20 while online: the server failed. Offline uses tp.offline (เชื่อมต่อไม่ได้).
  failed: {
    title: "มีบางอย่างผิดพลาด",
    body: "หน้านี้โหลดไม่สำเร็จ ลองอีกครั้งได้เลย",
  },
};
