// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { C2, payment } from "./fixtures.test-data";
import { PoolLogList } from "./pool-log-list";
import { RecentPoolLog } from "./recent-pool-log";

afterEach(cleanup);

const rowTexts = () => screen.getAllByRole("listitem").map((li) => li.textContent);

describe("PoolLogList", () => {
  it("groups entries under a heading per Bangkok day, keeping the server's order", () => {
    render(
      <PoolLogList
        entries={[
          payment("e1", "นุ่น", "2027-01-15T10:00:00Z"),
          // 18:30 UTC on the 14th is the 15th in Thailand.
          payment("e2", "กาย", "2027-01-14T18:30:00Z"),
          payment("e3", "ต้น", "2027-01-03T05:00:00Z"),
        ]}
      />,
    );
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["15 ม.ค.", "3 ม.ค."]);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("says who paid which Collection, who confirmed it, the amount with its sign, and money in in words", () => {
    render(<PoolLogList entries={[payment("e1", "นุ่น", "2027-01-15T10:00:00Z")]} />);
    const row = screen.getByRole("listitem");
    expect(row.textContent).toContain("นุ่น จ่ายรอบที่ 1");
    expect(row.textContent).toContain("แพรยืนยันสลิป");
    expect(row.textContent).toContain("+฿10,000");
    expect(row.textContent).toContain("เงินเข้า");
  });

  it("names a manual record with its method, a custom Collection name, the viewer and an edit", () => {
    render(
      <PoolLogList
        entries={[
          payment("e1", "กาย", "2027-01-16T03:00:00Z", { via: "manual", method: "cash", collection: C2, isEdited: true }),
          payment("e2", "นุ่น", "2027-01-16T02:00:00Z", { member: { memberId: "m3", displayName: "นุ่น", isViewer: true } }),
        ]}
      />,
    );
    const [manual, mine] = rowTexts();
    expect(manual).toContain("กาย จ่ายรอบที่ 2");
    expect(manual).toContain("ค่าที่พัก · แพรบันทึกเอง · เงินสด · แก้ไขแล้ว");
    expect(mine).toContain("นุ่น (ฉัน) จ่ายรอบที่ 1");
    // The default name is not repeated in the second line.
    expect(mine).not.toContain("เก็บเงินรอบที่ 1");
  });

  it("links a row when the server gives it an href", () => {
    render(<PoolLogList entries={[payment("e1", "นุ่น", "2027-01-15T10:00:00Z", { href: "/trips/t1/collections/c1" })]} />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/trips/t1/collections/c1");
  });

  it("renders nothing without entries", () => {
    const { container } = render(<PoolLogList entries={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("RecentPoolLog", () => {
  const entries = ["นุ่น", "กาย", "ต้น", "มิ้นท์"].map((name, i) => payment(`e${i}`, name, `2027-01-1${5 - i}T05:00:00Z`));

  it("shows the latest three with the day in each row and a link to the whole Pool log", () => {
    render(<RecentPoolLog entries={entries} allHref="/trips/t1/pool-log" />);
    expect(screen.getByRole("heading", { level: 2, name: "บันทึกกองกลางล่าสุด" })).toBeTruthy();
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toContain("15 ม.ค. · แพรยืนยันสลิป");
    expect(screen.getByRole("link", { name: "ดูทั้งหมด" }).getAttribute("href")).toBe("/trips/t1/pool-log");
  });

  it("honours a different limit", () => {
    render(<RecentPoolLog entries={entries} allHref="/x" limit={1} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("says there is nothing yet, with no link", () => {
    render(<RecentPoolLog entries={[]} allHref="/x" />);
    const section = screen.getByRole("heading", { name: "บันทึกกองกลางล่าสุด" }).closest("section")!;
    expect(within(section).getByText("ยังไม่มีเงินเข้าออก")).toBeTruthy();
    expect(within(section).queryByRole("link")).toBeNull();
  });
});
