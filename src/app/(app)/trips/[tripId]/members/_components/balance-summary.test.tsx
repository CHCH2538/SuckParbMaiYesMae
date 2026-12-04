// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SUMMARY_ROWS } from "../../balance/[memberId]/_components/balance-fixtures";
import { BalanceSummary, type BalanceSummaryProps } from "./balance-summary";

afterEach(cleanup);

const renderSummary = (extra: Partial<BalanceSummaryProps> = {}) =>
  render(<BalanceSummary rows={SUMMARY_ROWS} poolSatang={0} shortfallSatang={0} {...extra} />);

describe("BalanceSummary", () => {
  it("shows the help line", () => {
    renderSummary();
    expect(screen.getByText("ยอดสุทธิ = เงินที่ออกไป − ส่วนที่ต้องหาร · บวกคือได้คืน ลบคือต้องจ่าย")).toBeTruthy();
  });

  it("every row: the signed Balance with a word, linking to that Member's breakdown", () => {
    renderSummary();
    const ton = screen.getByRole("link", { name: /ต้น/ });
    expect(ton.getAttribute("href")).toBe("/trips/t1/balance/m0");
    expect(ton.textContent).toContain("+฿1,080");
    expect(ton.textContent).toContain("ได้คืน");
    const me = screen.getByRole("link", { name: /นุ่น \(ฉัน\)/ });
    expect(me.textContent).toContain("−฿770");
    expect(me.textContent).toContain("ต้องจ่าย");
  });

  it("zero reads ลงตัวแล้ว; null reads ยังไม่มีรายการเงิน with no figure", () => {
    renderSummary({
      rows: [
        { memberId: "a", displayName: "เอ็ม", isViewer: false, isNameOnly: false, hasShares: true, balanceSatang: 0, href: "/a" },
        { memberId: "b", displayName: "จูน", isViewer: false, isNameOnly: true, hasShares: false, balanceSatang: null, href: "/b" },
      ],
    });
    expect(screen.getByRole("link", { name: /เอ็ม/ }).textContent).toContain("ลงตัวแล้ว");
    const june = screen.getByRole("link", { name: /จูน/ });
    expect(june.textContent).toContain("ยังไม่มีรายการเงิน");
    expect(june.textContent).not.toContain("฿");
  });

  it("roles are pills: creator, Money holder, pending, name-only and Left (with its Balance)", () => {
    renderSummary({
      rows: [
        { memberId: "a", displayName: "ต้น", isViewer: false, isCreator: true, isMoneyHolder: true, isNameOnly: false, hasShares: true, balanceSatang: 1, href: "/a" },
        { memberId: "b", displayName: "จูน", isViewer: false, isNameOnly: true, isPendingMoneyHolder: true, hasShares: false, balanceSatang: null, href: "/b" },
        { memberId: "c", displayName: "ฟ้า", isViewer: false, isNameOnly: false, isLeft: true, hasShares: true, balanceSatang: -45_000, href: "/c" },
      ],
    });
    const ton = screen.getByRole("link", { name: /ต้น/ }).textContent;
    expect(ton).toContain("คนถือเงิน");
    expect(ton).toContain("คนสร้างทริป");
    const june = screen.getByRole("link", { name: /จูน/ }).textContent;
    expect(june).toContain("ยังไม่มี LINE");
    expect(june).toContain("รอตอบรับเป็นคนถือเงิน");
    const fah = screen.getByRole("link", { name: /ฟ้า/ }).textContent;
    expect(fah).toContain("ออกจากทริปแล้ว");
    expect(fah).toContain("−฿450");
  });

  it("paid in with nothing shared: the amount alone, no sign and no ได้คืน", () => {
    renderSummary({
      rows: [
        { memberId: "a", displayName: "เอ็ม", isViewer: false, isNameOnly: false, hasShares: false, balanceSatang: 1_000_000, href: "/a" },
        { memberId: "b", displayName: "จูน", isViewer: false, isNameOnly: false, hasShares: false, balanceSatang: null, href: "/b" },
      ],
    });
    const em = screen.getByRole("link", { name: /เอ็ม/ }).textContent ?? "";
    expect(em).toContain("฿10,000");
    expect(em).not.toContain("+");
    expect(em).not.toContain("ได้คืน");
    // Nobody has a share yet: the help line says the figures are money paid in.
    expect(screen.getByText("ยังไม่มีรายจ่ายให้หาร ยอดตอนนี้คือเงินที่แต่ละคนจ่ายเข้า")).toBeTruthy();
    expect(screen.queryByText(/ยอดสุทธิ/)).toBeNull();
  });

  it("mixed: rows with shares keep sign and word; a row without says it in the help line", () => {
    renderSummary({
      rows: [
        { memberId: "a", displayName: "ต้น", isViewer: false, isNameOnly: false, hasShares: true, balanceSatang: 108_000, href: "/a" },
        { memberId: "b", displayName: "กาย", isViewer: false, isNameOnly: false, hasShares: true, balanceSatang: -31_000, href: "/b" },
        { memberId: "c", displayName: "จูน", isViewer: false, isNameOnly: true, hasShares: false, balanceSatang: 500_000, href: "/c" },
      ],
    });
    expect(screen.getByRole("link", { name: /ต้น/ }).textContent).toContain("+฿1,080ได้คืน");
    expect(screen.getByRole("link", { name: /กาย/ }).textContent).toContain("ต้องจ่าย");
    const june = screen.getByRole("link", { name: /จูน/ }).textContent ?? "";
    expect(june).toContain("฿5,000");
    expect(june).not.toContain("+");
    expect(june).not.toContain("ได้คืน");
    const help = screen.getByText(/ยอดสุทธิ/).textContent;
    expect(help).toContain("บวกคือได้คืน ลบคือต้องจ่าย");
    expect(help).toContain("ยอดที่ไม่มี + หรือ − คือเงินที่จ่ายเข้า");
  });

  it("everyone has shares: the plain help line, no paid-in note", () => {
    renderSummary();
    expect(screen.queryByText(/ยอดที่ไม่มี/)).toBeNull();
  });

  it("creator view: rows open the member sheet", () => {
    renderSummary({ rowAction: (id) => `/trips/t1/members?member=${id}` });
    expect(screen.getByRole("link", { name: /บอม/ }).getAttribute("href")).toBe("/trips/t1/members?member=m4");
  });

  it("the Pool line closes the sum, or says what is short", () => {
    renderSummary({ poolSatang: 1_842_000 });
    const line = () => screen.getByText(/ยอดทุกคนรวมกัน/).closest("div")!.textContent;
    expect(line()).toContain("เงินในกองกลาง");
    expect(line()).toContain("ยอดทุกคนรวมกันเท่ากับเงินที่เหลือในกองกลาง");
    expect(line()).toContain("฿18,420");
    cleanup();
    renderSummary({ poolSatang: 0, shortfallSatang: 324_000 });
    expect(line()).toContain("เงินกองกลางขาด");
    expect(line()).toContain("฿3,240");
  });

  it("has no share button", () => {
    renderSummary();
    expect(screen.queryByText(/แชร์/)).toBeNull();
  });
});
