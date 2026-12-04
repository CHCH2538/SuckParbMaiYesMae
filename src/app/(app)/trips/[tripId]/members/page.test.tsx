// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MembersPage as MembersData, MemberView } from "@/server/data/members";
import { getStrings } from "@/strings";

vi.mock("next/navigation", () => ({ notFound: vi.fn(), useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/server/auth/session", () => ({ requireActor: vi.fn(async () => ({ userId: "U1", name: "ต้น" })) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
vi.mock("./actions", () => ({ addNameOnlyMemberAction: vi.fn(), removeMemberAction: vi.fn(), changeMoneyHolderAction: vi.fn() }));
const listMembers = vi.fn(async (): Promise<MembersData | null> => null);
vi.mock("@/server/data/members", () => ({ listMembersFor: () => listMembers() }));

const { default: MembersPage } = await import("./page");
const t = getStrings().members;

const member = (overrides: Partial<MemberView>): MemberView => ({
  id: "m",
  name: "x",
  isMe: false,
  isCreator: false,
  isMoneyHolder: false,
  isNameOnly: false,
  hasMoneyRecorded: false,
  ...overrides,
});

const data = (isViewerCreator: boolean): MembersData => ({
  isViewerCreator,
  isMoneyHolderLocked: false,
  closed: false,
  members: [
    member({ id: "m1", name: "ต้น", isCreator: true, isMe: isViewerCreator }),
    member({ id: "m2", name: "แพร", isMoneyHolder: true, isMe: !isViewerCreator }),
    member({ id: "m3", name: "จูน", isNameOnly: true }),
  ],
});

const props = { params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve({}) } as PageProps<"/trips/[tripId]/members">;

afterEach(cleanup);

describe("Members page (S16)", () => {
  it("shows everyone with their roles in words", async () => {
    listMembers.mockResolvedValueOnce(data(false));
    render(await MembersPage(props));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("สมาชิก (3)");
    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]!).getByText(t.list.creator)).toBeTruthy();
    expect(within(rows[1]!).getByText("แพร (ฉัน)")).toBeTruthy();
    expect(within(rows[1]!).getByText(t.list.moneyHolder)).toBeTruthy();
    expect(within(rows[2]!).getByText(t.list.nameOnly)).toBeTruthy();
  });

  it("gives a Member no management actions", async () => {
    listMembers.mockResolvedValueOnce(data(false));
    render(await MembersPage(props));
    expect(screen.queryByText(t.list.addName)).toBeNull();
    expect(screen.queryByRole("link", { name: t.list.inviteLink })).toBeNull();
    expect(screen.queryAllByRole("link", { name: /แพร|จูน/ })).toEqual([]);
  });

  it("gives the Trip creator add, invite link and a sheet per Member", async () => {
    listMembers.mockResolvedValueOnce(data(true));
    render(await MembersPage(props));
    expect(screen.getByText(t.list.addName)).toBeTruthy();
    expect(screen.getByRole("link", { name: t.list.inviteLink })).toHaveProperty("href", expect.stringMatching(/\/trips\/t1\/invite$/));
    expect(screen.getByRole("link", { name: /จูน/ })).toHaveProperty("href", expect.stringMatching(/\/trips\/t1\/members\?member=m3$/));
  });

  it("opens a Member's sheet: a name-only Member can be removed but can't hold the money", async () => {
    listMembers.mockResolvedValueOnce(data(true));
    render(await MembersPage({ ...props, searchParams: Promise.resolve({ member: "m3" }) }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText(t.sheet.holderNeedsLine)).toBeTruthy();
    expect(within(sheet).getByRole("link", { name: /ลบจูนออกจากทริป/ })).toHaveProperty("href", expect.stringMatching(/member=m3&step=remove$/));
  });

  it("never offers to remove the Money holder", async () => {
    listMembers.mockResolvedValueOnce(data(true));
    render(await MembersPage({ ...props, searchParams: Promise.resolve({ member: "m2", step: "remove" }) }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText(t.sheet.cantRemove)).toBeTruthy();
    expect(within(sheet).queryByRole("button", { name: /ลบแพรออก/ })).toBeNull();
  });
});
