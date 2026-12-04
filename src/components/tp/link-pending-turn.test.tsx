// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { Settings } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";

const status = { pending: false };
vi.mock("next/link", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/link")>()),
  useLinkStatus: () => status,
}));

const { LinkPendingTurn } = await import("./link-pending-turn");
const { IconButton } = await import("./icon-button");
const { Icon } = await import("./icon");

afterEach(() => {
  cleanup();
  status.pending = false;
});

const gear = (turn: "flip" | "notch") => (
  <LinkPendingTurn turn={turn}>
    <Icon icon={Settings} />
  </LinkPendingTurn>
);

describe("LinkPendingTurn", () => {
  it("is marked pending only while the link's next screen loads", () => {
    const { container, rerender } = render(gear("notch"));
    const wrap = () => container.firstElementChild!;
    expect(wrap().hasAttribute("data-pending")).toBe(false);
    status.pending = true;
    rerender(gear("notch"));
    expect(wrap().hasAttribute("data-pending")).toBe(true);
  });

  it("turns on press and while pending, on the ease-out, and not under reduced motion", () => {
    const { container } = render(gear("flip"));
    const wrap = container.firstElementChild!;
    const cls = wrap.getAttribute("class")!;
    expect(cls).toContain("group-active:rotate-180");
    expect(cls).toContain("data-[pending]:rotate-180");
    expect(cls).toContain("ease-[cubic-bezier(.23,1,.32,1)]");
    expect(cls).toContain("motion-reduce:transition-none");
    expect(wrap.getAttribute("aria-hidden")).toBe("true");
    expect(wrap.querySelector("svg")).toBeTruthy();
  });
});

describe("IconButton pendingTurn", () => {
  it("makes the link the press group and turns its icon", () => {
    const { getByRole } = render(<IconButton href="/s" icon={Settings} label="ตั้งค่าทริป" pendingTurn="notch" />);
    const link = getByRole("link", { name: "ตั้งค่าทริป" });
    expect(link.className).toContain("group");
    expect(link.querySelector("svg")!.parentElement!.getAttribute("class")).toContain("group-active:rotate-60");
  });

  it("leaves a plain icon link alone", () => {
    const { getByRole } = render(<IconButton href="/s" icon={Settings} label="ตั้งค่าทริป" />);
    const link = getByRole("link", { name: "ตั้งค่าทริป" });
    expect(link.className.split(" ")).not.toContain("group");
    expect(link.innerHTML).not.toContain("rotate");
  });
});
