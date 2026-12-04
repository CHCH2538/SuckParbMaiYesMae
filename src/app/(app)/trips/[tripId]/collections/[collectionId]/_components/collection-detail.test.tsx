// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CollectionDetail, type CollectionDetailProps } from "./collection-detail";
import { formatThaiDate } from "@/domain/thai-date";
import type { CollectionMemberRow, CollectionSummary } from "./types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/trips/t1/collections/c1" }));

afterEach(cleanup);

const summary: CollectionSummary = {
  collectionId: "c1",
  collectionNumber: 1,
  name: "เก็บเงินรอบที่ 1",
  dueDate: "2027-01-15",
  isOverdue: false,
  collectedSatang: 4_000_000,
  totalSatang: 6_000_000,
  paidCount: 4,
  memberCount: 6,
};

const row = (memberId: string, status: CollectionMemberRow["status"], extra: Partial<CollectionMemberRow> = {}): CollectionMemberRow => ({
  memberId,
  displayName: memberId,
  status,
  owedSatang: 1_000_000,
  paidSatang: status === "paid" ? 1_000_000 : 0,
  remainingSatang: status === "paid" ? 0 : 1_000_000,
  ...extra,
});

function renderDetail(props: Partial<CollectionDetailProps> = {}) {
  return render(<CollectionDetail summary={summary} members={[]} canRecord={false} {...props} />);
}

const headings = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

describe("CollectionDetail", () => {
  it("groups Members: unpaid, partial, waiting, then paid, then exempt, each in Trip order", () => {
    renderDetail({
      members: [
        row("ต้น", "paid", { paidVia: "slip", confirmedAt: "2027-01-03T05:00:00Z" }),
        row("ชิน", "exempt", { owedSatang: 0, remainingSatang: 0 }),
        row("กาย", "partial", { paidSatang: 500_000, remainingSatang: 500_000 }),
        row("นุ่น", "unpaid"),
        row("มิ้นท์", "waiting"),
        row("บอม", "unpaid"),
      ],
    });
    expect(headings()).toEqual(["ยังไม่จ่าย (2)", "จ่ายบางส่วน (1)", "รอตรวจสลิป (1)", "จ่ายแล้ว (1)", "ไม่ต้องจ่ายรอบนี้ (1)"]);
    const names = screen.getAllByRole("listitem").map((li) => li.querySelector(".font-semibold")?.textContent);
    expect(names).toEqual(["นุ่น", "บอม", "กาย", "มิ้นท์", "ต้น", "ชิน"]);
  });

  it("says each status in words, not colour alone", () => {
    renderDetail({
      members: [
        row("นุ่น", "unpaid"),
        row("กาย", "partial", { paidSatang: 500_000, remainingSatang: 500_000, paidVia: "manual", method: "cash", recordedByName: "แพร", confirmedAt: "2027-01-16T03:00:00Z" }),
        row("มิ้นท์", "waiting"),
        row("ต้น", "paid", { paidVia: "slip", confirmedAt: "2027-01-03T05:00:00Z" }),
      ],
    });
    expect(screen.getByText("ต้องจ่าย ฿10,000")).toBeTruthy();
    expect(screen.getByText("ยังไม่ส่งสลิป")).toBeTruthy();
    expect(screen.getByText(`ได้รับ ฿5,000 · แพรบันทึกเอง ${formatThaiDate("2027-01-16")} · เงินสด`)).toBeTruthy();
    expect(screen.getByText("เหลือ ฿5,000")).toBeTruthy();
    expect(screen.getByText("รอตรวจสลิป", { selector: "span" })).toBeTruthy();
    expect(screen.getByText("ส่งสลิปแล้ว รอคนถือเงินตรวจ")).toBeTruthy();
    expect(screen.getByText(`ยืนยันสลิปแล้ว ${formatThaiDate("2027-01-03")}`)).toBeTruthy();
    // Paid is a filled pill with a tick, unpaid a dashed outline: the shape differs too.
    const paidPill = screen.getByText("จ่ายแล้ว", { selector: "span" });
    expect(paidPill.className).toContain("bg-ink");
    expect(paidPill.querySelector("svg")).not.toBeNull();
    expect(screen.getByText("ต้องจ่าย ฿10,000").className).toContain("border-dashed");
  });

  it("shows บันทึกเอง on unpaid and partial rows only when canRecord, never on waiting, paid or exempt", () => {
    const members = [
      row("นุ่น", "unpaid"),
      row("กาย", "partial", { paidSatang: 500_000, remainingSatang: 500_000 }),
      row("มิ้นท์", "waiting"),
      row("ต้น", "paid"),
      row("ชิน", "exempt", { owedSatang: 0, remainingSatang: 0 }),
    ];
    const recordHref = (id: string) => `/record?member=${id}`;

    renderDetail({ members, canRecord: false, recordHref });
    expect(screen.queryByRole("link", { name: /บันทึกเอง/ })).toBeNull();
    cleanup();

    renderDetail({ members, canRecord: true, recordHref });
    const links = screen.getAllByRole("link", { name: /บันทึกเอง/ });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/record?member=นุ่น", "/record?member=กาย"]);
    expect(links[0]!.getAttribute("aria-label")).toBe("บันทึกเองว่านุ่นจ่าย");
    expect(links[0]!.className).not.toContain("border-transparent");
    // Unpaid: the amount moves into the row's second line, so it is still said.
    expect(screen.getByText("ต้องจ่าย ฿10,000").tagName).toBe("SPAN");
    // Partial: the "เหลือ" pill stays next to the button.
    expect(screen.getByText("เหลือ ฿5,000")).toBeTruthy();
  });

  it("marks the viewer's row and the Money holder's row", () => {
    renderDetail({
      members: [
        row("นุ่น", "unpaid", { isViewer: true }),
        row("แพร", "paid", { isMoneyHolder: true }),
        row("ต้น", "paid", { isViewer: true, isMoneyHolder: true }),
        row("กาย", "unpaid"),
      ],
    });
    expect(screen.getByText("นุ่น (ฉัน)")).toBeTruthy();
    expect(screen.getByText("แพร · คนถือเงิน")).toBeTruthy();
    expect(screen.getByText("ต้น (ฉัน) · คนถือเงิน")).toBeTruthy();
    expect(screen.getByText("กาย")).toBeTruthy();
  });

  it("shows an overpaid Member as paid, with the excess kept in their Balance", () => {
    renderDetail({
      members: [row("บอม", "paid", { paidSatang: 1_200_000, remainingSatang: 0, paidVia: "slip", confirmedAt: "2027-01-05T05:00:00Z" })],
    });
    expect(screen.getByText("จ่ายแล้ว", { selector: "span" })).toBeTruthy();
    expect(screen.getByText(`ยืนยันสลิปแล้ว ${formatThaiDate("2027-01-05")} · เกินมา ฿2,000 นับเข้ายอดของบอม`)).toBeTruthy();
  });

  it("lists exempt Members last, never as unpaid, and leaves them out of 'ต่อคน'", () => {
    renderDetail({
      members: [row("ชิน", "exempt", { owedSatang: 0, remainingSatang: 0 }), row("นุ่น", "unpaid")],
      canRecord: true,
      recordHref: (id) => `/r/${id}`,
    });
    const exempt = screen.getByRole("heading", { name: "ไม่ต้องจ่ายรอบนี้ (1)" }).closest("section")!;
    expect(within(exempt).getByText("ชิน")).toBeTruthy();
    expect(within(exempt).queryByRole("link")).toBeNull();
    expect(within(within(exempt).getByRole("list")).queryByText(/ต้องจ่าย|ยังไม่/)).toBeNull();
    expect(headings().at(-1)).toBe("ไม่ต้องจ่ายรอบนี้ (1)");
    expect(screen.getByText(`฿10,000 ต่อคน · ภายใน ${formatThaiDate("2027-01-15")}`)).toBeTruthy();
  });

  it("drops 'ต่อคน' when amounts differ per Member", () => {
    renderDetail({ members: [row("นุ่น", "unpaid"), row("กาย", "unpaid", { owedSatang: 500_000, remainingSatang: 500_000 })] });
    expect(screen.getByText(`ภายใน ${formatThaiDate("2027-01-15")}`)).toBeTruthy();
  });

  it("names the due date and the unpaid count when overdue, and marks unpaid rows", () => {
    renderDetail({ summary: { ...summary, isOverdue: true }, members: [row("นุ่น", "unpaid")] });
    const banner = screen.getByRole("status");
    expect(within(banner).getByText("เลยกำหนดแล้ว")).toBeTruthy();
    expect(within(banner).getByText(`ครบกำหนด ${formatThaiDate("2027-01-15")} · ยังไม่จ่าย 2 คน`)).toBeTruthy();
    expect(screen.getByRole("list").textContent).toContain("เลยกำหนดแล้ว");
    const pill = screen.getByText("ต้องจ่าย ฿10,000");
    expect(pill.className).toContain("bg-tomato");
  });

  it("shows the share prompt only when just created and a share slot is given", () => {
    renderDetail({ justCreated: true });
    expect(screen.queryByText("เริ่มเก็บเงินรอบที่ 1 แล้ว")).toBeNull();
    cleanup();
    renderDetail({ justCreated: true, shareSlot: <button type="button">แชร์ในกลุ่ม</button> });
    expect(screen.getByText("เริ่มเก็บเงินรอบที่ 1 แล้ว")).toBeTruthy();
    expect(screen.getByRole("button", { name: "แชร์ในกลุ่ม" })).toBeTruthy();
  });

  it("has no manage section without `manage` (a Member who is not the creator or Money holder)", () => {
    renderDetail({ members: [row("นุ่น", "unpaid")] });
    expect(screen.queryByRole("heading", { name: "จัดการรอบเก็บเงินนี้" })).toBeNull();
  });

  it("offers edit and delete links at the end when delete is allowed", () => {
    renderDetail({
      members: [row("นุ่น", "unpaid")],
      manage: { editHref: "/c1?edit=1", deleteHref: "/c1?delete=1" },
    });
    expect(headings().at(-1)).toBe("จัดการรอบเก็บเงินนี้");
    const section = screen.getByRole("heading", { name: "จัดการรอบเก็บเงินนี้" }).closest("section")!;
    expect(within(section).getByRole("link", { name: "แก้ไขชื่อและวันครบกำหนด" }).getAttribute("href")).toBe("/c1?edit=1");
    const del = within(section).getByRole("link", { name: /ลบรอบเก็บเงินนี้/ });
    expect(del.getAttribute("href")).toBe("/c1?delete=1");
    expect(del.textContent).toContain("ลบได้ เพราะยังไม่มีใครจ่าย");
  });

  it("shows delete disabled, with why, when there is no deleteHref", () => {
    renderDetail({ members: [row("นุ่น", "paid")], manage: { editHref: "/c1?edit=1" } });
    const section = screen.getByRole("heading", { name: "จัดการรอบเก็บเงินนี้" }).closest("section")!;
    expect(within(section).getAllByRole("link").map((a) => a.textContent)).toEqual(["แก้ไขชื่อและวันครบกำหนด"]);
    expect(within(section).getByText("ลบรอบเก็บเงินนี้")).toBeTruthy();
    expect(within(section).getByText("ลบไม่ได้ เพราะมีคนจ่ายหรือส่งสลิปแล้ว")).toBeTruthy();
  });

  // The toast arrives with the page, so its words go in just after mount (Toast, C-6).
  it("shows the saved toast after recording a payment in full", async () => {
    renderDetail({ recordedToast: { displayName: "กาย", amountSatang: 1_000_000, remainingSatang: 0 } });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("บันทึกแล้ว กายจ่าย ฿10,000"));
  });

  it("says what is left in the saved toast after a part payment", async () => {
    renderDetail({ recordedToast: { displayName: "กาย", amountSatang: 500_000, remainingSatang: 500_000 } });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("บันทึกแล้ว กายจ่าย ฿5,000 เหลือ ฿5,000"));
  });
});
