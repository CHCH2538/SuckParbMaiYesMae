// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { format, getStrings } from "@/strings";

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
