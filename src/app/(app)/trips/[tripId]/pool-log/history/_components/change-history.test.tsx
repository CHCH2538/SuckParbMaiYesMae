// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { C1, C2 } from "../../_components/fixtures.test-data";
import type { ChangeEntry } from "../../_components/types";
import { ChangeHistory } from "./change-history";

afterEach(cleanup);

const PRAE = { memberId: "m6", displayName: "แพร" };
const TON = { memberId: "m1", displayName: "ต้น", isViewer: true };
const GUY = { memberId: "m2", displayName: "กาย" };

const slipConfirmed: ChangeEntry = {
  changeId: "h1",
  at: "2027-01-15T07:32:00Z",
  actor: PRAE,
  action: "create",
  subject: { kind: "collectionPayment", recordId: "p1", member: { memberId: "m3", displayName: "นุ่น" }, collection: C1, via: "slip" },
  fields: [{ field: "amount", after: 1_000_000 }],
};
const manual: ChangeEntry = {
  changeId: "h2",
  at: "2027-01-15T03:00:00Z",
  actor: PRAE,
  action: "create",
  subject: { kind: "collectionPayment", recordId: "p2", member: GUY, collection: C1, via: "manual" },
  fields: [
    { field: "amount", after: 500_000 },
    { field: "method", after: "cash" },
    { field: "receivedDate", after: "2027-01-15" },
  ],
};
const edited: ChangeEntry = {
  changeId: "h3",
  at: "2027-01-10T05:00:00Z",
  actor: TON,
  action: "edit",
  subject: { kind: "collection", recordId: "c2", collection: C2 },
  fields: [
    { field: "memberAmount", member: GUY, before: 500_000, after: 1_000_000 },
    { field: "dueDate", before: "2027-03-01", after: "2027-03-15" },
    { field: "note", after: "รวมค่ามัดจำ" },
  ],
};
const deleted: ChangeEntry = {
  changeId: "h4",
  at: "2027-01-09T05:00:00Z",
  actor: TON,
  action: "delete",
  subject: { kind: "collection", recordId: "c3", collection: { collectionId: "c3", collectionNumber: 3, name: "เก็บเงินรอบที่ 3" } },
  fields: [{ field: "amount", before: 300_000 }],
  reason: "เปิดซ้ำกับรอบที่ 2",
};

const items = () => screen.getAllByRole("listitem").filter((li) => li.querySelector("p"));

describe("ChangeHistory", () => {
  it("says it is read-only and the same for everyone, then groups changes by day", () => {
    render(<ChangeHistory changes={[slipConfirmed, manual, edited, deleted]} />);
    expect(screen.getByText(/แก้ไขหรือลบไม่ได้/)).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["15 ม.ค.", "10 ม.ค.", "9 ม.ค."]);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("names who did what to whose record, with the time", () => {
    render(<ChangeHistory changes={[slipConfirmed, manual, edited, deleted]} />);
    const titles = items().map((li) => li.querySelector("p")?.textContent);
    expect(titles).toEqual([
      "แพร ยืนยันสลิปของนุ่น",
      "แพร บันทึกการจ่ายของกาย",
      "ต้น (ฉัน) แก้ไขเก็บเงินรอบที่ 2",
      "ต้น (ฉัน) ลบเก็บเงินรอบที่ 3",
    ]);
    expect(items()[0]?.textContent).toContain("14:32 น.");
    // A custom Collection name leads the second line.
    expect(items()[2]?.textContent).toContain("ค่าที่พัก · 12:00 น.");
  });

  it("reads each edited field as a sentence for screen readers: from, to", () => {
    render(<ChangeHistory changes={[edited]} />);
    const row = items()[0]!;
    expect(within(row).getByText("ยอดของกาย จาก ฿5,000 เป็น ฿10,000").classList.contains("sr-only")).toBe(true);
    expect(within(row).getByText("ครบกำหนด จาก 1 มี.ค. เป็น 15 มี.ค.")).toBeTruthy();
    expect(within(row).getByText("หมายเหตุ จาก ว่าง เป็น รวมค่ามัดจำ")).toBeTruthy();
    expect(row.querySelectorAll("del")).toHaveLength(3);
  });

  it("lists what a create set", () => {
    render(<ChangeHistory changes={[manual]} />);
    expect(screen.getByText("ยอด ฿5,000")).toBeTruthy();
    expect(screen.getByText("จ่ายโดย เงินสด")).toBeTruthy();
    expect(screen.getByText("วันที่ได้รับ 15 ม.ค.")).toBeTruthy();
  });

  it("marks a delete in words, keeps what was removed, and shows the reason", () => {
    render(<ChangeHistory changes={[deleted]} />);
    expect(screen.getByText("ลบแล้ว")).toBeTruthy();
    expect(screen.getByText("ยอดต่อคน ก่อนลบ ฿3,000")).toBeTruthy();
    expect(screen.getByText("เหตุผลจากต้น")).toBeTruthy();
    expect(screen.getByText("“เปิดซ้ำกับรอบที่ 2”")).toBeTruthy();
  });

  it("one record's history names it and links back to everything", () => {
    render(
      <ChangeHistory
        changes={[manual]}
        recordFilter={{ subject: manual.subject, clearHref: "/trips/t1/pool-log/history" }}
        moreHref="/trips/t1/pool-log/history?record=p2&limit=60"
      />,
    );
    expect(screen.getByText("เฉพาะ: การจ่ายของกาย · เก็บเงินรอบที่ 1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "ดูทั้งหมด" }).getAttribute("href")).toBe("/trips/t1/pool-log/history");
    expect(screen.getByRole("link", { name: "ดูเพิ่ม" })).toBeTruthy();
  });

  it("empty: says what will appear", () => {
    render(<ChangeHistory changes={[]} />);
    expect(screen.getByText("ยังไม่มีการเปลี่ยนแปลง")).toBeTruthy();
  });
});
