// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SavedToast } from "./saved-toast";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/trips/t1/collections/c1" }));

beforeEach(() => {
  vi.useFakeTimers();
  replace.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("SavedToast", () => {
  it("shows the message, then leaves and clears the query so it never shows again", () => {
    render(<SavedToast message="ลบเก็บเงินรอบที่ 2 แล้ว" clearHref="/trips/t1" />);
    expect(screen.getByRole("status").textContent).toBe("ลบเก็บเงินรอบที่ 2 แล้ว");
    expect(replace).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("status").textContent).toBe("");
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/trips/t1", { scroll: false });
  });

  it("clears to the current path when no clearHref is given", () => {
    render(<SavedToast message="บันทึกแล้ว กายจ่าย ฿5,000" />);
    act(() => vi.advanceTimersByTime(3000));
    expect(replace).toHaveBeenCalledWith("/trips/t1/collections/c1", { scroll: false });
  });

  it("shows again for a new message", () => {
    const { rerender } = render(<SavedToast message="บันทึกแล้ว กายจ่าย ฿5,000" />);
    act(() => vi.advanceTimersByTime(3000));
    rerender(<SavedToast message="บันทึกแล้ว นุ่นจ่าย ฿10,000" />);
    expect(screen.getByRole("status").textContent).toBe("บันทึกแล้ว นุ่นจ่าย ฿10,000");
  });
});
