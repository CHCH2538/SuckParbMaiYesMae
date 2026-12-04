// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BalanceRow } from "./balance-row";

afterEach(cleanup);

describe("BalanceRow", () => {
  it.each([
    [27_500, "+฿275", "ได้คืน"],
    [-86_000, "−฿860", "ต้องจ่าย"],
    [0, "฿0", "ลงตัวแล้ว"],
  ])("shows %i with its sign and a word", (satang, amount, word) => {
    render(<BalanceRow balance={{ satang, hasShares: true }} displayName="นุ่น" href="/trips/t1/members" />);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/trips/t1/members");
    expect(link.textContent).toContain("ยอดของฉัน");
    expect(link.textContent).toContain(word);
    expect(link.textContent).toContain(amount);
  });

  it("before any expense is shared: what I paid in, with no sign or refund word", () => {
    render(<BalanceRow balance={{ satang: 1_000_000, hasShares: false }} displayName="นุ่น" href="/m" />);
    const text = screen.getByRole("link").textContent ?? "";
    expect(text).toContain("จ่ายเข้าแล้ว · ยังไม่มีรายจ่ายให้หาร");
    expect(text).toContain("฿10,000");
    expect(text).not.toContain("+");
    expect(text).not.toContain("ได้คืน");
  });
});
