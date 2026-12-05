// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { MaskedPromptPayId } from "@/domain/promptpay-id";
import { MoneyHolderSection, type MoneyHolderSectionProps } from "./money-holder-section";

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(cleanup);

const masked = "xxx-xxx-5678" as MaskedPromptPayId;
const base: MoneyHolderSectionProps = {
  holder: { name: "ต้น", isMe: true },
  promptPay: { kind: "phone", masked },
  changeHref: "/trips/t1/promptpay?from=settings",
  membersHref: "/trips/t1/members",
};

function renderSection(props: Partial<MoneyHolderSectionProps> = {}) {
  const { container } = render(<MoneyHolderSection {...base} {...props} />);
  return container;
}

describe("MoneyHolderSection", () => {
  it("gives the Money holder the way into the change flow, with the masked account", () => {
    const section = renderSection();
    expect(within(section).getByRole("heading", { name: "คนถือเงิน" })).toBeTruthy();
    expect(within(section).getByText("ต้น (ฉัน)")).toBeTruthy();
    const account = within(section).getByRole("link", { name: /พร้อมเพย์รับเงิน/ });
    expect(account.getAttribute("href")).toBe("/trips/t1/promptpay?from=settings");
    expect(account.textContent).toContain("เบอร์มือถือ xxx-xxx-5678");
    expect(within(section).queryByText(/เฉพาะ/)).toBeNull();
  });

  it("shows anyone else the account with no link, and who can change it", () => {
    const section = renderSection({ holder: { name: "แพร", isMe: false }, changeHref: undefined });
    expect(within(section).getByText("แพร")).toBeTruthy();
    expect(within(section).queryByText(/\(ฉัน\)/)).toBeNull();
    expect(within(section).getByText("เบอร์มือถือ xxx-xxx-5678")).toBeTruthy();
    expect(within(section).queryByRole("link", { name: /พร้อมเพย์รับเงิน/ })).toBeNull();
    expect(within(section).getByText("เฉพาะแพรเปลี่ยนบัญชีรับเงินได้")).toBeTruthy();
  });

  it("links who holds the money to the Members screen while it can still change", () => {
    const section = renderSection();
    const who = within(section).getByRole("link", { name: /ต้น \(ฉัน\)/ });
    expect(who.getAttribute("href")).toBe("/trips/t1/members");
    expect(who.textContent).toContain("เปลี่ยนคนถือเงินได้ในหน้าสมาชิก");
    expect(within(section).queryByText(/ล็อก/)).toBeNull();
  });

  it("shows the day it locked, with no link, once the first Payment is confirmed", () => {
    const section = renderSection({ lockedOn: "2026-12-05" });
    expect(within(section).getByText("ล็อกตั้งแต่ 5 ธ.ค.")).toBeTruthy();
    expect(within(section).queryByRole("link", { name: /ต้น/ })).toBeNull();
    expect(within(section).queryByText("เปลี่ยนคนถือเงินได้ในหน้าสมาชิก")).toBeNull();
  });

  // Every Pool wallet has a PromptPay (dev-lead): null is a data error, and the change screen has no
  // account to show, so the row never links there.
  it("says no PromptPay is set yet, with no link even for the Money holder", () => {
    const section = renderSection({ promptPay: null });
    expect(within(section).getByText("ยังไม่ได้ใส่")).toBeTruthy();
    expect(within(section).queryByRole("link", { name: /พร้อมเพย์รับเงิน/ })).toBeNull();
    expect(section.textContent).not.toContain("xxx");
  });

  it("says no PromptPay is set yet to anyone else, with no link", () => {
    const section = renderSection({ promptPay: null, holder: { name: "แพร", isMe: false }, changeHref: undefined });
    expect(within(section).getByText("ยังไม่ได้ใส่")).toBeTruthy();
    expect(within(section).queryByRole("link", { name: /พร้อมเพย์รับเงิน/ })).toBeNull();
    expect(within(section).getByText("เฉพาะแพรเปลี่ยนบัญชีรับเงินได้")).toBeTruthy();
  });

  it("on a Closed Trip shows the account read-only, without saying who can change it", () => {
    const section = renderSection({ changeHref: undefined, closed: true });
    expect(within(section).queryByRole("link", { name: /พร้อมเพย์รับเงิน/ })).toBeNull();
    expect(within(section).queryByText(/เปลี่ยนบัญชีรับเงินได้/)).toBeNull();
  });
});
