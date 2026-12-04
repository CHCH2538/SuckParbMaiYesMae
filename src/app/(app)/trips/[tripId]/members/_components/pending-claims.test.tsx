// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getStrings } from "@/strings";

let finish: (value: { ok: true }) => void = () => {};
const approveClaimAction = vi.fn(() => new Promise<{ ok: true }>((resolve) => (finish = resolve)));
vi.mock("../actions", () => ({ approveClaimAction: () => approveClaimAction(), rejectClaimAction: vi.fn() }));
const { PendingClaims } = await import("./pending-claims");

const t = getStrings().members.claims;
const claims = [
  { id: "c1", memberId: "m3", claimantName: "บี", memberName: "จูน" },
  { id: "c2", memberId: "m4", claimantName: "ฟ้า", memberName: "ต้น" },
];

afterEach(cleanup);

describe("PendingClaims", () => {
  it("spins only the pressed button; the others wait, and the busy line is read once", async () => {
    render(<PendingClaims tripId="t1" claims={claims} />);
    const approves = screen.getAllByRole("button", { name: t.approve });
    expect(approves).toHaveLength(2);
    await act(async () => fireEvent.click(approves[0]!));

    const buttons = screen.getAllByRole("button");
    expect(buttons.filter((b) => b.getAttribute("aria-busy") === "true")).toHaveLength(1);
    expect(buttons.filter((b) => b.getAttribute("aria-disabled") === "true")).toHaveLength(4);
    const announcing = screen.getAllByRole("status").filter((s) => s.textContent);
    expect(announcing).toHaveLength(1);

    await act(async () => finish({ ok: true }));
  });

  it("uses no primary button, since several claims can wait at once", () => {
    render(<PendingClaims tripId="t1" claims={claims} />);
    for (const button of screen.getAllByRole("button", { name: t.approve })) {
      expect(button.className).not.toContain("bg-ink");
    }
  });
});
