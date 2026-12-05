// Claude connection (SUC-29): the consent screen at /oauth/authorize and the settings list at
// /account/claude. The app asking is named by its host (claude.ai), which can't be faked; the name its
// own document gives is shown beside it, never alone. `{name}`, `{host}` and `{date}` are filled in.
export const claudeConnection = {
  consent: {
    pageTitle: "เชื่อมกับ Claude",
    title: "ให้ {name} เข้าถึงทริปของคุณไหม",
    /** Under the title: where the request comes from and who is signed in. */
    from: "จาก {host}",
    signedInAs: "เข้าสู่ระบบอยู่ในชื่อ {name}",
    /** Claude Code: the browser goes back to this computer, not to a website. */
    loopback: "แอปนี้รันอยู่บนคอมพิวเตอร์เครื่องนี้ อนุญาตเฉพาะถ้าคุณเพิ่งกดเชื่อมจาก Claude Code บนเครื่องนี้เอง",
    returnsTo: "เสร็จแล้วจะกลับไปที่ {host}",

    readTitle: "ดูทริปของคุณ",
    readBody: "ทริปที่คุณอยู่ สมาชิก รอบเก็บเงิน รายจ่าย และยอดของแต่ละคน",
    /** PDPA minimum (security review): other Members' data leaves the app. */
    privacy: "ข้อมูลทริปที่คุณเห็น รวมถึงชื่อและจำนวนเงินของสมาชิกคนอื่น จะถูกส่งไปให้ Claude",
    writeLabel: "ให้แก้ไขแทนคุณได้ด้วย",
    writeSub: "บันทึกรายจ่าย สร้างรอบเก็บเงิน และจัดการสมาชิก ไม่ติ๊กไว้ Claude จะดูได้อย่างเดียว",

    allow: "อนุญาต",
    allowing: "กำลังเชื่อม…",
    deny: "ไม่อนุญาต",
    manage: "ยกเลิกการเชื่อมได้ทุกเมื่อที่หน้าตั้งค่า Claude",

    /** The request isn't from Claude: nothing is sent anywhere. */
    notClaude: {
      title: "เชื่อมได้เฉพาะ Claude",
      body: "ลิงก์นี้ไม่ได้มาจาก Claude ทริปป่วนเลยไม่ได้ส่งอะไรออกไป",
    },
    /** A broken or changed request. */
    invalid: {
      title: "เปิดคำขอนี้ไม่ได้",
      body: "ลิงก์เชื่อมไม่ครบหรือไม่ถูกต้อง ลองกดเชื่อมใหม่จาก Claude",
    },
    tooMany: "เชื่อม Claude ไว้ครบ 10 อันแล้ว ยกเลิกอันที่ไม่ใช้ในหน้าตั้งค่าก่อน",
    rateLimited: "กดเชื่อมบ่อยเกินไป รอสักพักแล้วลองใหม่",
    failed: "เชื่อมไม่สำเร็จ ลองอีกครั้ง",
  },

  settings: {
    title: "เชื่อมกับ Claude",
    lead: "Claude ที่เชื่อมไว้ดูทริปของคุณได้ ยกเลิกเมื่อไหร่ ใช้ต่อไม่ได้ทันที",
    readOnly: "ดูอย่างเดียว",
    readWrite: "ดูและแก้ไข",
    connectedOn: "เชื่อมเมื่อ {date}",
    lastUsed: "ใช้ล่าสุด {date}",
    disconnect: "ยกเลิกการเชื่อม",
    disconnecting: "กำลังยกเลิก…",
    disconnectFailed: "ยกเลิกไม่สำเร็จ ลองอีกครั้ง",
    empty: {
      title: "ยังไม่ได้เชื่อมกับ Claude",
      body: "เพิ่มทริปป่วนเป็น connector ใน Claude แล้วกลับมาดูหรือยกเลิกได้ที่นี่",
    },
  },

  /** On a Change history row made through Claude. A fact, not a warning. */
  viaClaude: "ผ่าน Claude",
};
