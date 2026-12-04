// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { format, getStrings } from "@/strings";

vi.mock("../actions", () => ({ createInviteLinkAction: vi.fn(), turnOffInviteLinkAction: vi.fn() }));
const { InvitePanel } = await import("./invite-panel");

const t = getStrings().members.invite;
const link = { url: "https://example.test/join/x", shareHref: "https://line.me/R/share?text=x", messages: [] };

afterEach(cleanup);

describe("InvitePanel", () => {
  it("S04 just created: confirms the Trip, offers share and copy, and a way to the Trip", () => {
    render(<InvitePanel tripId="t1" state="on" link={link} created={{ tripName: "โตเกียว", tripHref: "/trips/t1" }} />);
    expect(screen.getByRole("heading", { level: 2, name: t.createdTitle })).toBeTruthy();
    expect(screen.getByText(format(t.createdBody, { name: "โตเกียว" }))).toBeTruthy();
    expect(screen.getByRole("link", { name: t.share }).getAttribute("href")).toBe(link.shareHref);
    expect(screen.getByRole("button", { name: t.copy })).toBeTruthy();
    expect(screen.getByRole("link", { name: t.goToTrip }).getAttribute("href")).toBe("/trips/t1");
    expect(screen.queryByRole("button", { name: t.turnOff })).toBeNull();
    expect(screen.getByText(t.seesMembers)).toBeTruthy();
  });

  it("manage view: shows the link with turn off", () => {
    render(<InvitePanel tripId="t1" state="on" link={link} />);
    expect(screen.queryByText(t.createdTitle)).toBeNull();
    expect(screen.getByRole("button", { name: t.turnOff })).toBeTruthy();
    expect(screen.getByText(t.seesMembers)).toBeTruthy();
  });
});
