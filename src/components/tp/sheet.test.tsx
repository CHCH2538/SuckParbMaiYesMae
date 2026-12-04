// @vitest-environment jsdom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "./sheet";

// vaul measures and listens for media queries; jsdom has neither.
vi.stubGlobal(
  "matchMedia",
  (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }) as unknown as MediaQueryList,
);

// Radix Presence matches the animation by CSS.escape(name); jsdom has no CSS global.
if (!globalThis.CSS?.escape) vi.stubGlobal("CSS", { escape: (value: string) => value });

afterEach(cleanup);

const dialog = () => screen.getByRole("dialog");
const inDialog = () => dialog().contains(document.activeElement);

/** Close, then finish vaul's slide-out animation (jsdom never runs it), so Radix unmounts and restores focus. */
async function closeWithEscape() {
  const content = dialog();
  fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
  await waitFor(() => expect(content.getAttribute("data-state")).toBe("closed"));
  // jsdom has no AnimationEvent, so fireEvent would drop animationName.
  const end = Object.assign(new Event("animationend", { bubbles: true }), {
    animationName: getComputedStyle(content).animationName,
  });
  act(() => {
    content.dispatchEvent(end);
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

function Controlled() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        เปิดจากแถว
      </button>
      <Sheet open={open} onOpenChange={setOpen} title="สมาชิก">
        <a href="#a">ทุกคน</a>
      </Sheet>
    </>
  );
}

describe("Sheet focus (C-1)", () => {
  it("moves focus in on open, keeps Tab inside, and Escape returns focus to the trigger", async () => {
    render(
      <>
        <button type="button">ก่อนชีต</button>
        <Sheet title="สมาชิก" trigger={<button type="button">สมาชิก</button>}>
          <button type="button">ทุกคน</button>
          <button type="button">นุ่น</button>
        </Sheet>
        <button type="button">หลังชีต</button>
      </>,
    );
    const trigger = screen.getByRole("button", { name: "สมาชิก" });
    trigger.focus();
    fireEvent.click(trigger);

    await waitFor(() => expect(inDialog()).toBe(true));
    // The first control is the close button.
    expect(document.activeElement?.getAttribute("aria-label")).toBe("ปิด");

    // Tab from the last control wraps to the first; Shift+Tab from the first wraps to the last.
    const last = screen.getByRole("button", { name: "นุ่น" });
    act(() => last.focus());
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("ปิด");
    fireEvent.keyDown(document.activeElement as Element, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);

    // Focus that escapes to the page behind is pulled back in.
    act(() => (document.querySelector("button") as HTMLButtonElement).focus());
    expect(inDialog()).toBe(true);

    await closeWithEscape();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("a controlled sheet with no trigger returns focus to what opened it", async () => {
    render(<Controlled />);
    const opener = screen.getByRole("button", { name: "เปิดจากแถว" });
    opener.focus();
    fireEvent.click(opener);

    await waitFor(() => expect(inDialog()).toBe(true));

    await closeWithEscape();
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
