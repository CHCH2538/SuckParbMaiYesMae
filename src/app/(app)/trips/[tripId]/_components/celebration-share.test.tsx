// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SavedToast } from "../collections/[collectionId]/_components/saved-toast";
import { getStrings } from "@/strings";
import { CelebrationShare } from "./celebration-share";

const liff = vi.hoisted(() => ({ canShareToLine: vi.fn(), shareToLine: vi.fn() }));
vi.mock("@/lib/liff", () => liff);
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const share = { title: "เก็บเงินรอบที่ 2 ครบแล้ว", messages: [{ type: "text" as const, text: "ครบ" }], fallbackUrl: "https://line.me/R/share?text=x" };

beforeEach(() => {
  liff.canShareToLine.mockResolvedValue(true);
  liff.shareToLine.mockResolvedValue("sent");
  replace.mockClear();
  window.history.replaceState(null, "", "/trips/t1/approvals?confirmed=s1&payment=p1");
});
afterEach(cleanup);

describe("CelebrationShare (SUC-45 fallback)", () => {
  it("names the moment, and once shared goes away and drops payment from the URL", async () => {
    render(<CelebrationShare share={share} />);
    expect(screen.getByRole("heading", { name: "เก็บเงินรอบที่ 2 ครบแล้ว" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "แชร์ในกลุ่ม" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "เก็บเงินรอบที่ 2 ครบแล้ว" })).toBeNull());
    expect(replace).toHaveBeenCalledWith("/trips/t1/approvals?confirmed=s1", { scroll: false });
  });

  it("moves focus to the screen's title when it goes away, so focus never drops to the page", async () => {
    render(
      <>
        <h1>ยืนยันสลิป</h1>
        <CelebrationShare share={share} />
      </>,
    );
    const button = await screen.findByRole("button", { name: "แชร์ในกลุ่ม" });
    button.focus();
    fireEvent.click(button);
    const title = screen.getByRole("heading", { level: 1, name: "ยืนยันสลิป" });
    await waitFor(() => expect(document.activeElement).toBe(title));
    // Focusable by script only: not added to the Tab order.
    expect(title.getAttribute("tabindex")).toBe("-1");
  });

  it("stays when the picker was closed without sending", async () => {
    liff.shareToLine.mockResolvedValue("cancelled");
    render(<CelebrationShare share={share} />);
    fireEvent.click(await screen.findByRole("button", { name: "แชร์ในกลุ่ม" }));
    await waitFor(() => expect(liff.shareToLine).toHaveBeenCalled());
    expect(screen.getByRole("heading", { name: "เก็บเงินรอบที่ 2 ครบแล้ว" })).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("hands its result line to the screen's toast, so only one toast shows", async () => {
    render(
      <>
        <CelebrationShare share={share} />
        <SavedToast message="ยืนยันแล้ว กายจ่าย ฿500" clearHref="/trips/t1/approvals" />
      </>,
    );
    const button = await screen.findByRole("button", { name: "แชร์ในกลุ่ม" });
    fireEvent.click(button);
    // The screen's toast now says the share went out; the share section shows no second one.
    await waitFor(() => expect(screen.getAllByText(getStrings().share.sent)).toHaveLength(1));
    expect(screen.queryByText("ยืนยันแล้ว กายจ่าย ฿500")).toBeNull();
  });
});
