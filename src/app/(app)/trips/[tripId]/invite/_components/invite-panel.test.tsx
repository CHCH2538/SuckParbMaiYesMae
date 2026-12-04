// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { format, getStrings } from "@/strings";

// Outside LINE by default: the share button is LINE's share link.
const liff = vi.hoisted(() => ({ canShareToLine: vi.fn(), shareToLine: vi.fn() }));
vi.mock("@/lib/liff", () => liff);
beforeEach(() => {
  liff.canShareToLine.mockResolvedValue(false);
  liff.shareToLine.mockResolvedValue("sent");
});

const turnOffInviteLinkAction = vi.fn(async () => ({ ok: true as const }));
const createInviteLinkAction = vi.fn(async () => ({ ok: true as const }));
vi.mock("../actions", () => ({
  createInviteLinkAction: () => createInviteLinkAction(),
  turnOffInviteLinkAction: () => turnOffInviteLinkAction(),
}));
const { InvitePanel } = await import("./invite-panel");

const t = getStrings().members.invite;
const link = { url: "https://example.test/join/x", shareHref: "https://line.me/R/share?text=x", messages: [] };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function blockClipboard() {
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: vi.fn(async () => Promise.reject(new Error("blocked"))) } });
}

describe("InvitePanel", () => {
  it("S04 just created: confirms the Trip as the screen's heading, offers share and copy, and a way to the Trip", () => {
    render(<InvitePanel tripId="t1" state="on" link={link} created={{ tripName: "โตเกียว", tripHref: "/trips/t1" }} />);
    expect(screen.getByRole("heading", { level: 1, name: t.createdTitle })).toBeTruthy();
    expect(screen.getByText(format(t.createdBody, { name: "โตเกียว" }))).toBeTruthy();
    expect(screen.getByRole("link", { name: t.share }).getAttribute("href")).toBe(link.shareHref);
    expect(screen.getByRole("button", { name: t.copy })).toBeTruthy();
    expect(screen.getByRole("link", { name: t.goToTrip }).getAttribute("href")).toBe("/trips/t1");
    expect(screen.queryByRole("button", { name: t.turnOff })).toBeNull();
    // No link on screen yet, so no line about who can see it.
    expect(screen.queryByText(t.seesMembers)).toBeNull();
  });

  it("shows the share result in the screen's one toast, never a second one on top (A-30)", async () => {
    liff.canShareToLine.mockResolvedValue(true);
    render(<InvitePanel tripId="t1" state="on" link={link} />);
    const share = await screen.findByRole("button", { name: t.share });
    await act(async () => fireEvent.click(share));
    const toasts = screen.getAllByRole("status").filter((r) => r.getAttribute("aria-live") === "polite" && r.className.includes("fixed"));
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.textContent).toBe(getStrings().share.sent);
  });

  it("turns the link off with the danger button: tomato, not the ink primary (A-36)", () => {
    render(<InvitePanel tripId="t1" state="on" link={link} />);
    fireEvent.click(screen.getByRole("button", { name: t.turnOff }));
    const confirm = screen.getByRole("button", { name: t.confirmOff });
    expect(confirm.className).toContain("bg-tomato");
    expect(confirm.className).not.toContain("bg-ink");
  });

  it("manage view: shows the link with turn off", () => {
    render(<InvitePanel tripId="t1" state="on" link={link} />);
    expect(screen.queryByText(t.createdTitle)).toBeNull();
    expect(screen.getByRole("button", { name: t.turnOff })).toBeTruthy();
    expect(screen.getByText(t.seesMembers)).toBeTruthy();
  });

  it("when the clipboard is blocked, shows the link selected and says how to copy it", async () => {
    blockClipboard();
    render(<InvitePanel tripId="t1" state="on" link={link} created={{ tripName: "โตเกียว", tripHref: "/trips/t1" }} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.copy })));
    const input = screen.getByLabelText(t.link) as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe(link.url);
    expect(screen.getByText(t.copyFailed)).toBeTruthy();
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByText(t.copyFailed).closest("p")!.id);
  });

  it("asks before turning the link off, and cancelling puts focus back", async () => {
    render(<InvitePanel tripId="t1" state="on" link={link} />);
    fireEvent.click(screen.getByRole("button", { name: t.turnOff }));
    const confirm = screen.getByRole("group", { name: t.confirmOffTitle });
    expect(confirm.textContent).toContain(t.confirmOffBody);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: t.keepOn }));
    expect(turnOffInviteLinkAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: t.keepOn }));
    expect(screen.queryByRole("group", { name: t.confirmOffTitle })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: t.turnOff }));

    fireEvent.click(screen.getByRole("button", { name: t.turnOff }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.confirmOff })));
    expect(turnOffInviteLinkAction).toHaveBeenCalledTimes(1);
  });

  it("moves focus to what replaced the pressed button: Make a new link when off, the new link when on", () => {
    const { rerender } = render(<InvitePanel tripId="t1" state="on" link={link} />);
    rerender(<InvitePanel tripId="t1" state="off" link={null} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: t.renew }));
    rerender(<InvitePanel tripId="t1" state="on" link={link} />);
    expect(document.activeElement).toBe(screen.getByLabelText(t.link));
  });

  it("after a new link replaces a turned-off one, says the old link no longer works", async () => {
    const { rerender } = render(<InvitePanel tripId="t1" state="off" link={null} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.renew })));
    rerender(<InvitePanel tripId="t1" state="on" link={link} />);
    expect(screen.getByText(t.renewedHelp)).toBeTruthy();
  });
});
