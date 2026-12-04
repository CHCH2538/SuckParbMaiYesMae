// Collections (SUC-10): New Collection (S07), Collection detail (S08) and recording a payment by hand.
// The Thai term for a Collection is รอบเก็บเงิน ("เก็บเงินรอบที่ 1").
export const collections = {
  defaultName: "เก็บเงินรอบที่ {number}",
  /** One generic line for `{ ok: false, error: "failed" | "forbidden" }`. */
  failed: "บันทึกไม่สำเร็จ ลองอีกครั้ง",
  /** The Trip home toast after a Collection is deleted (`?deleted=<number>`). */
  deleted: "ลบเก็บเงินรอบที่ {number} แล้ว",

  /** S08 created: the message LINE's share screen pre-fills. Never a Balance. */
  share: {
    button: "แชร์ในกลุ่ม",
    text: "{name}\n{amount} ต่อคน · ภายใน {date}\nกดจ่ายได้เลย {url}",
    textNoAmount: "{name}\nภายใน {date}\nกดจ่ายได้เลย {url}",
  },

  new: {
    title: "เริ่มเก็บเงิน",
    amountLabel: "จำนวนต่อคน",
    amountHelp: "ทุกคนจ่ายเท่ากัน ปรับรายคนได้ข้างล่าง",
    total: "รวม {amount} จาก {count} คน",
    perMember: "ปรับยอดรายคน",
    perMemberChanged: "ปรับแล้ว {count} คน",
    perMemberHelp: "เว้นว่างไว้ = จ่ายเท่าคนอื่น · ใส่ 0 ถ้าคนนี้ไม่ต้องจ่าย",
    memberAmountLabel: "ยอดของ",
    dueLabel: "ครบกำหนด",
    dueHelp: "บอทจะเตือนคนที่ยังไม่จ่ายก่อนถึงวันนี้",
    nameLabel: "ชื่อรอบ (ไม่ใส่ก็ได้)",
    nameHelp: "ไม่ใส่ จะใช้ชื่อ {name}",
    submit: "เริ่มเก็บเงิน",
    saving: "กำลังบันทึก…",
    errorSummary: "แก้ {count} ช่องก่อนเริ่มเก็บเงิน",
    /** The Shortfall prompt (`?topUp=1`): the amount is prefilled with the Shortfall per Member. */
    topUp: "เก็บเพิ่มเพื่อปิดยอดที่ขาด {amount}",
    issues: {
      amount: {
        required: "ใส่จำนวนเงินต่อคน",
        invalid: "ใส่เป็นตัวเลข เช่น 1,500",
        too_small: "ใส่จำนวนเงินมากกว่า ฿0",
      },
      dueDate: {
        required: "เลือกวันครบกำหนด",
        invalid: "เลือกวันจากปฏิทิน",
        past: "วันครบกำหนดต้องเป็นวันนี้หรือหลังจากนี้",
      },
      memberAmount: {
        invalid: "ใส่เป็นตัวเลข หรือ 0 ถ้าไม่ต้องจ่าย",
      },
      name: {
        too_long: "ชื่อยาวไป ตัดให้สั้นลง",
      },
      other: "เช็กช่องนี้อีกครั้ง",
    },
  },

  detail: {
    perMember: "{amount} ต่อคน",
    due: "ภายใน {date}",
    collected: "เข้ากองกลางแล้ว จาก {total} · {paid} จาก {count} คน",
    progress: "จ่ายครบแล้ว {paid} จาก {count} คน",
    overdueTitle: "เลยกำหนดแล้ว",
    overdueBody: "ครบกำหนด {date} · ยังไม่จ่าย {count} คน",
    createdTitle: "เริ่มเก็บเงินรอบที่ {number} แล้ว",
    createdBody: "แชร์ในกลุ่ม LINE ให้ทุกคนเห็นยอดและกดจ่ายได้เลย ข้อความจะส่งในชื่อคุณ",
    sections: {
      unpaid: "ยังไม่จ่าย ({count})",
      partial: "จ่ายบางส่วน ({count})",
      waiting: "รอตรวจสลิป ({count})",
      paid: "จ่ายแล้ว ({count})",
      exempt: "ไม่ต้องจ่ายรอบนี้ ({count})",
    },
    sub: {
      unpaid: "ยังไม่ส่งสลิป",
      unpaidOwes: "ต้องจ่าย {amount}",
      overdue: "เลยกำหนดแล้ว",
      overdueOwes: "ต้องจ่าย {amount} · เลยกำหนดแล้ว",
      waiting: "ส่งสลิปแล้ว รอคนถือเงินตรวจ",
      received: "ได้รับ {amount}",
      slip: "ยืนยันสลิปแล้ว {date}",
      manual: "{name}บันทึกเอง {date}",
      over: "เกินมา {amount} เก็บไว้ในยอด",
    },
    method: {
      transfer: "โอน",
      cash: "เงินสด",
    },
    pill: {
      owes: "ต้องจ่าย {amount}",
      left: "เหลือ {amount}",
      waiting: "รอตรวจ",
      paid: "จ่ายแล้ว",
    },
    viewer: "{name} (ฉัน)",
    moneyHolder: "{name} · คนถือเงิน",
    record: "บันทึกเอง",
    recordFor: "บันทึกเองว่า{name}จ่าย",
    /** The viewer's own pay button (S08 → S09). */
    pay: "จ่าย {amount}",
    /** The viewer's own Slip waits for the Money holder (S08 → S10). */
    viewSlip: "ดูสลิปที่ส่ง",
    holderPendingTitle: "รอคนถือเงินคนใหม่ตอบรับก่อน",
    holderPendingBody: "ระหว่างนี้ยังบันทึกการจ่ายไม่ได้",
    /** S08 manage: the Trip creator or Money holder, at the end of the screen. */
    manage: {
      title: "จัดการเก็บเงินรอบนี้",
      edit: "แก้ไขชื่อและวันครบกำหนด",
      delete: "ลบเก็บเงินรอบนี้",
      deleteOk: "ลบได้ เพราะยังไม่มีใครจ่าย",
      deleteBlocked: "ลบไม่ได้ เพราะมีคนจ่ายหรือส่งสลิปแล้ว",
    },
  },

  /** S08 edit sheet: name and due date only. Amounts are fixed once the Collection has started. */
  edit: {
    title: "แก้ไขเก็บเงินรอบที่ {number}",
    nameLabel: "ชื่อรอบ (ไม่ใส่ก็ได้)",
    nameHelp: "ไม่ใส่ จะใช้ชื่อ {name}",
    dueLabel: "ครบกำหนด",
    dueHelp: "บอทจะเตือนคนที่ยังไม่จ่ายก่อนถึงวันนี้",
    amountsFixed: "ยอดเงินแก้ไม่ได้ เพราะเริ่มเก็บเงินรอบนี้แล้ว",
    history: "การแก้ไขจะอยู่ในประวัติการแก้ไขที่ทุกคนเห็น",
    submit: "บันทึกการแก้ไข",
    saving: "กำลังบันทึก…",
    errorSummary: "แก้ {count} ช่องก่อนบันทึก",
    issues: {
      name: {
        too_long: "ชื่อยาวไป ตัดให้สั้นลง",
      },
      dueDate: {
        required: "เลือกวันครบกำหนด",
        invalid: "เลือกวันจากปฏิทิน",
        past: "วันครบกำหนดต้องเป็นวันนี้หรือหลังจากนี้",
      },
      other: "เช็กช่องนี้อีกครั้ง",
    },
  },

  /** S08 delete: the confirm step. Only while nobody has paid or sent a Slip. */
  delete: {
    title: "ลบเก็บเงินรอบที่ {number}?",
    body: "ยังไม่มีใครจ่ายรอบนี้ ลบแล้วรอบนี้จะหายจากทริป แต่ยังอยู่ในประวัติการแก้ไข",
    confirm: "ลบเก็บเงินรอบนี้",
    cancel: "ยกเลิก",
    close: "ปิด",
    deleting: "กำลังลบ…",
    /** Someone paid or sent a Slip after the sheet opened. */
    forbidden: "ลบไม่ได้แล้ว เพราะมีคนจ่ายหรือส่งสลิปแล้ว",
  },

  record: {
    title: "บันทึกการจ่ายเอง",
    owes: "ต้องจ่าย",
    amountLabel: "ได้รับ",
    statusPaid: "ครบยอด {name}จะเป็นจ่ายแล้ว",
    statusOver: "ครบยอด {name}จะเป็นจ่ายแล้ว · เกินมา {amount} เก็บไว้ในยอด",
    statusPartial: "น้อยกว่า {owed} = จ่ายบางส่วน · {name}จะเหลือ {left}",
    statusHint: "ใส่ยอดที่ได้รับ เช่น 5,000",
    methodLabel: "จ่ายยังไง",
    transfer: "โอนเข้าบัญชี",
    transferTo: "โอนเข้าบัญชี{name}",
    cash: "เงินสด",
    dateLabel: "วันที่ได้รับ",
    noteLabel: "หมายเหตุ (ไม่ใส่ก็ได้)",
    footnote: "ทุกคนในทริปเห็นว่าคุณเป็นคนบันทึก รายการนี้จะขึ้นในบันทึกกองกลางเป็นเงินเข้า",
    submit: "บันทึกว่า{name}จ่าย {amount}",
    submitPlain: "บันทึกการจ่าย",
    saving: "กำลังบันทึก…",
    errorSummary: "แก้ {count} ช่องก่อนบันทึก",
    done: "บันทึกแล้ว {name}จ่าย {amount}",
    doneLeft: "บันทึกแล้ว {name}จ่าย {amount} เหลือ {left}",
    issues: {
      amount: {
        required: "ใส่ยอดที่ได้รับ",
        invalid: "ใส่เป็นตัวเลข เช่น 5,000",
        too_small: "ใส่ยอดมากกว่า ฿0",
      },
      receivedDate: {
        invalid: "เลือกวันจากปฏิทิน",
        future: "วันที่ได้รับต้องเป็นวันนี้หรือก่อนหน้า",
      },
      method: {
        required: "เลือกว่าจ่ายยังไง",
      },
      note: {
        too_big: "หมายเหตุยาวไป ใช้ไม่เกิน 200 ตัวอักษร",
      },
      other: "เช็กช่องนี้อีกครั้ง",
    },
  },
};
