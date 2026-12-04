// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Amount, formatBaht } from "./amount";
import { Button } from "./button";
import { Field, TextAreaField } from "./field";
import { Pill } from "./pill";

afterEach(cleanup);

describe("Button", () => {
  it("is not clickable while busy and announces its busy label", () => {
    const onClick = vi.fn();
    render(
      <Button busy busyLabel="กำลังสร้างทริป…" onClick={onClick}>
        สร้างทริป
      </Button>,
    );
    const button = screen.getByRole("button");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("กำลังสร้างทริป…");
    // Still focusable, so keyboard focus is not lost while it works.
    expect(button.hasAttribute("disabled")).toBe(false);
  });

  it("clicks normally when not busy, with an empty status region ready", () => {
    const onClick = vi.fn();
    render(
      <Button busy={false} onClick={onClick}>
        สร้างทริป
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "สร้างทริป" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

describe("Field", () => {
  it("wires the error to the input: aria-invalid, aria-describedby, text and icon", () => {
    render(<Field label="ชื่อทริป" error="ใส่ชื่อทริป" help="เช่น โตเกียว 5 วัน" />);
    const input = screen.getByLabelText("ชื่อทริป");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    const message = document.getElementById(describedBy!);
    expect(message?.textContent).toBe("ใส่ชื่อทริป");
    expect(message?.querySelector("svg")).not.toBeNull();
    // The error replaces the help while it is shown.
    expect(screen.queryByText("เช่น โตเกียว 5 วัน")).toBeNull();
  });

  it("points to the help text when there is no error", () => {
    render(<Field label="ไปที่ไหน" help="เมืองหรือประเทศ" />);
    const input = screen.getByLabelText("ไปที่ไหน");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(document.getElementById(input.getAttribute("aria-describedby")!)?.textContent).toBe("เมืองหรือประเทศ");
  });

  it("counts characters in a textarea", () => {
    render(<TextAreaField label="เหตุผล" maxLength={200} help="แพรจะเห็นข้อความนี้" />);
    const area = screen.getByLabelText("เหตุผล");
    fireEvent.change(area, { target: { value: "รูปไม่ชัด" } });
    expect(document.getElementById(area.getAttribute("aria-describedby")!)?.textContent).toContain("9/200");
  });
});

describe("Pill", () => {
  it.each(["paid", "unpaid", "wait", "alert"] as const)("%s renders its word plus an icon", (variant) => {
    const { container } = render(<Pill variant={variant}>ต้องจ่าย ฿10,000</Pill>);
    const pill = container.firstElementChild!;
    expect(pill.textContent).toBe("ต้องจ่าย ฿10,000");
    expect(pill.querySelector("svg")).not.toBeNull();
  });
});

describe("Amount", () => {
  it("formats baht with the sign first and comma thousands", () => {
    expect(formatBaht(10000)).toBe("฿10,000");
    expect(formatBaht(-770)).toBe("−฿770");
    expect(formatBaht(1200, { plus: true })).toBe("+฿1,200");
    expect(formatBaht(1234.5, { decimals: 2 })).toBe("฿1,234.50");
  });

  it("renders ฿10,000 and −฿770 with a true minus", () => {
    const { container } = render(
      <>
        <Amount value={10000} size="lg" />
        <Amount value={-770} size="sm" />
      </>,
    );
    const [big, small] = Array.from(container.querySelectorAll(".tp-amt"));
    if (!big || !small) throw new Error("amounts not rendered");
    expect(big.textContent).toBe("฿10,000");
    expect(small.textContent).toBe("−฿770");
    expect(small.textContent!.charCodeAt(0)).toBe(0x2212);
    expect(big.querySelector(".tp-cur")?.textContent).toBe("฿");
  });
});
