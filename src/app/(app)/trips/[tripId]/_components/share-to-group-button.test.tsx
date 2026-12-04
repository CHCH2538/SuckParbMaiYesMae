// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getStrings } from "@/strings";

const liff = vi.hoisted(() => ({ canShareToLine: vi.fn(), shareToLine: vi.fn() }));
vi.mock("@/lib/liff", () => liff);
const { ShareToGroupButton } = await import("./share-to-group-button");

const t = getStrings().share;
const messages = [{ type: "text" as const, text: "ชวนเข้าทริป" }];
const fallbackUrl = "https://line.me/R/share?text=x";
const props = { messages, fallbackUrl, label: "แชร์ในกลุ่ม" };

beforeEach(() => {
  liff.shareToLine.mockResolvedValue("sent");
});
afterEach(cleanup);

describe("ShareToGroupButton", () => {
  it("without LINE's share picker: a link to LINE's share URL, in a new tab", async () => {
    liff.canShareToLine.mockResolvedValue(false);
    render(<ShareToGroupButton {...props} />);
    const link = await screen.findByRole("link", { name: "แชร์ในกลุ่ม" });
    expect(link.getAttribute("href")).toBe(fallbackUrl);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    fireEvent.click(link);
    expect(liff.shareToLine).not.toHaveBeenCalled();
  });

  it("is the share link until LIFF answers, so it always works", () => {
    liff.canShareToLine.mockReturnValue(new Promise(() => {}));
    render(<ShareToGroupButton {...props} />);
    expect(screen.getByRole("link", { name: "แชร์ในกลุ่ม" }).getAttribute("href")).toBe(fallbackUrl);
  });

  it("with the picker: sends the messages through it and says they were sent", async () => {
    liff.canShareToLine.mockResolvedValue(true);
    render(<ShareToGroupButton {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "แชร์ในกลุ่ม" }));
    expect(liff.shareToLine).toHaveBeenCalledWith(messages);
    expect(await screen.findByText(t.sent)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("with the picker closed without sending: says nothing was shared yet", async () => {
    liff.canShareToLine.mockResolvedValue(true);
    liff.shareToLine.mockResolvedValue("cancelled");
    render(<ShareToGroupButton {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "แชร์ในกลุ่ม" }));
    expect(await screen.findByText(t.cancelled)).toBeTruthy();
    expect(screen.getByRole("button", { name: "แชร์ในกลุ่ม" })).toBeTruthy();
  });

  it("with onResult: hands the result to the screen's toast and shows none of its own (A-30)", async () => {
    liff.canShareToLine.mockResolvedValue(true);
    liff.shareToLine.mockResolvedValue("cancelled");
    const onResult = vi.fn();
    render(<ShareToGroupButton {...props} onResult={onResult} />);
    fireEvent.click(await screen.findByRole("button", { name: "แชร์ในกลุ่ม" }));
    await vi.waitFor(() => expect(onResult).toHaveBeenCalledWith({ message: t.cancelled, isSent: false }));
    expect(screen.queryByText(t.cancelled)).toBeNull();
  });

  it("its own toast sits clear of the home indicator", async () => {
    liff.canShareToLine.mockResolvedValue(true);
    render(<ShareToGroupButton {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "แชร์ในกลุ่ม" }));
    const toast = (await screen.findByText(t.sent)).closest("[aria-live]");
    expect(toast?.className).toContain("bottom-[calc(24px+env(safe-area-inset-bottom))]");
  });

  it("when the picker fails: says nothing was shared and falls back to the share link", async () => {
    liff.canShareToLine.mockResolvedValue(true);
    liff.shareToLine.mockResolvedValue("unavailable");
    render(<ShareToGroupButton {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "แชร์ในกลุ่ม" }));
    expect(await screen.findByText(t.cancelled)).toBeTruthy();
    expect(screen.getByRole("link", { name: "แชร์ในกลุ่ม" }).getAttribute("href")).toBe(fallbackUrl);
  });
});
