// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MemberView } from "@/server/data/members";
import { format, getStrings } from "@/strings";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh: vi.fn() }) }));
const cancelMoneyHolderRequestAction = vi.fn(async () => ({ ok: true as const }));
const removeMemberAction = vi.fn(async () => ({ ok: true as const }));
vi.mock("../actions", () => ({
  cancelMoneyHolderRequestAction: () => cancelMoneyHolderRequestAction(),
  proposeMoneyHolderAction: vi.fn(),
  removeMemberAction: () => removeMemberAction(),
}));
const { MemberSheet } = await import("./member-sheet");

const t = getStrings().members;
const base = "/trips/t1/members";

const member = (overrides: Partial<MemberView>): MemberView => ({
  id: "m",
  name: "x",
  isMe: false,
  isCreator: false,
  isMoneyHolder: false,
  isNameOnly: false,
  isPendingMoneyHolder: false,
  hasMoneyRecorded: false,
  ...overrides,
});

/** The Members list as the page renders it: one link per Member, then the sheet. */
function Screen({ ids, open, step = "actions" }: { ids: string[]; open: MemberView | null; step?: "actions" | "remove" }) {
  return (
    <main>
      <ul>
        {ids.map((id) => (
          <li key={id}>
            <a href={`${base}?member=${id}`}>{id}</a>
          </li>
        ))}
      </ul>
      <MemberSheet tripId="t1" basePath={base} member={open} step={step} holderName="ต้น" isMoneyHolderLocked={false} />
    </main>
  );
}

beforeAll(() => {
  // The sheet (vaul) asks for these; jsdom has neither.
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

describe("MemberSheet", () => {
  it("takes focus when it opens from a row, and gives each step its own focus", async () => {
    const jun = member({ id: "m2", name: "จูน", isNameOnly: true });
    const { rerender } = render(<Screen ids={["m1", "m2"]} open={null} />);
    screen.getByText("m2").focus();

    // Opening (the URL gains ?member=): focus moves into the sheet (Sheet's autoFocus, #70).
    rerender(<Screen ids={["m1", "m2"]} open={jun} />);
    await waitFor(() => expect(document.activeElement?.closest("[role=dialog]")).toBeTruthy());

    // The remove row is swapped out for the confirm: focus goes to Cancel, the safe choice.
    rerender(<Screen ids={["m1", "m2"]} open={jun} step="remove" />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: t.remove.cancel }));

    // Back to the list: focus returns to the remove row.
    rerender(<Screen ids={["m1", "m2"]} open={jun} step="actions" />);
    expect(document.activeElement?.getAttribute("href")).toBe(`${base}?member=m2&step=remove`);
  });


  it("cancelling a Money holder request closes the sheet, then confirms and puts focus back on the row", async () => {
    const pendingHolder = member({ id: "m2", name: "แพร", isPendingMoneyHolder: true });
    const { rerender } = render(<Screen ids={["m1", "m2", "m3"]} open={pendingHolder} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.sheet.cancelRequest })));
    expect(cancelMoneyHolderRequestAction).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith(base, { scroll: false });
    // No toast while the sheet is up: it would sit under the sheet, hidden from screen readers.
    expect(screen.queryByText(t.list.requestCancelled)).toBeNull();

    rerender(<Screen ids={["m1", "m2", "m3"]} open={null} />);
    // The sheet slides away first (vaul keeps it mounted meanwhile).
    await waitFor(() => expect(screen.getByText(t.list.requestCancelled)).toBeTruthy(), { timeout: 3000 });
    expect(document.activeElement?.textContent).toBe("m2");
  });

  it("after removing a Member, focus goes to the next row", async () => {
    const jun = member({ id: "m2", name: "จูน", isNameOnly: true });
    const { rerender } = render(<Screen ids={["m1", "m2", "m3"]} open={jun} step="remove" />);
    const confirm = screen.getByRole("button", { name: format(t.remove.confirm, { name: "จูน" }) });
    // The danger button: tomato, not the ink primary of the safe action (A-36).
    expect(confirm.className).toContain("bg-tomato");
    expect(confirm.className).not.toContain("bg-ink");
    await act(async () => fireEvent.click(confirm));
    expect(removeMemberAction).toHaveBeenCalled();

    rerender(<Screen ids={["m1", "m3"]} open={null} />);
    await waitFor(() => expect(document.activeElement?.textContent).toBe("m3"), { timeout: 3000 });
    expect(screen.getByText(format(t.list.removed, { name: "จูน" }))).toBeTruthy();
  });
});
