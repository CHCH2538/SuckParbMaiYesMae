// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReturnFocus } from "./return-focus";

function Sheet({ openerId }: { openerId?: string }) {
  useReturnFocus(openerId);
  return <button type="button">ปิด</button>;
}

function Page({ open, openerId }: { open: boolean; openerId?: string }) {
  return (
    <>
      <a id="record-m2" href="?member=m2">
        บันทึกเอง
      </a>
      <a id="other" href="#">
        อื่น
      </a>
      {open ? <Sheet openerId={openerId} /> : null}
    </>
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useReturnFocus", () => {
  it("moves focus to the opener when the sheet closes and focus has dropped to the page", () => {
    vi.useFakeTimers();
    // Opened from a link in LINE: nothing on the page had focus.
    const { rerender } = render(<Page open openerId="record-m2" />);
    (document.activeElement as HTMLElement | null)?.blur();
    rerender(<Page open={false} openerId="record-m2" />);
    act(() => vi.runAllTimers());
    expect(document.activeElement?.id).toBe("record-m2");
  });

  it("leaves focus alone when it already landed somewhere", () => {
    vi.useFakeTimers();
    const { rerender } = render(<Page open openerId="record-m2" />);
    rerender(<Page open={false} openerId="record-m2" />);
    document.getElementById("other")!.focus();
    act(() => vi.runAllTimers());
    expect(document.activeElement?.id).toBe("other");
  });

  it("does nothing when the close went to a screen without the opener", () => {
    vi.useFakeTimers();
    const { unmount } = render(<Sheet openerId="record-m9" />);
    unmount();
    act(() => vi.runAllTimers());
    expect(document.activeElement).toBe(document.body);
  });
});
