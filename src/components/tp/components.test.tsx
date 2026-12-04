// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Amount } from "./amount";
import { Button } from "./button";
import { RadioChoices } from "./choice";
import { Field, TextAreaField } from "./field";
import { Pill } from "./pill";
import { PoolHero } from "./pool-hero";
import { TopBar } from "./top-bar";

// Radix radio groups measure themselves; jsdom has no ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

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

  it("the code variant is still a labelled text input with its help", () => {
    render(<Field variant="code" label="ตัวย่อ 3 ตัว" value="HND" readOnly help="ตามปลายทาง" />);
    const input = screen.getByLabelText("ตัวย่อ 3 ตัว") as HTMLInputElement;
    expect(input.value).toBe("HND");
    expect(input.className).toContain("font-display");
    expect(document.getElementById(input.getAttribute("aria-describedby")!)?.textContent).toBe("ตามปลายทาง");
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

// formatBaht and the whole-satang check are tested in src/domain/money.test.ts.
describe("Amount", () => {
  it("renders ฿10,000 and −฿770 with a true minus", () => {
    const { container } = render(
      <>
        <Amount satang={1000000} size="lg" />
        <Amount satang={-77000} size="sm" />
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

describe("PoolHero", () => {
  it("shows a signed amount with plus, or words in place of the amount with value", () => {
    const { container, rerender } = render(<PoolHero label="ยอดของฉัน" satang={108000} plus />);
    expect(container.querySelector(".tp-amt")?.textContent).toBe("+฿1,080");
    rerender(<PoolHero label="ปิดทริปแล้ว 12 เม.ย." satang={0} value="ทุกคนเหลือ ฿0" />);
    expect(container.querySelector(".tp-amt")).toBeNull();
    expect(screen.getByText("ทุกคนเหลือ ฿0")).toBeTruthy();
  });
});

describe("RadioChoices segmented", () => {
  const tones = [
    { value: "sod", label: "สด" },
    { value: "pastel", label: "พาสเทล" },
    { value: "khem", label: "เข้ม" },
  ];

  it("is one labelled radio group of words, with no tick squares", () => {
    const onValueChange = vi.fn();
    render(<RadioChoices layout="segmented" label="โทน" value="sod" onValueChange={onValueChange} options={tones} />);
    const group = screen.getByRole("radiogroup", { name: "โทน" });
    expect(group.querySelectorAll("[aria-hidden]")).toHaveLength(0);
    expect(screen.getByRole("radio", { name: "สด" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "พาสเทล" }));
    expect(onValueChange).toHaveBeenCalledWith("pastel");
  });
});

describe("TopBar", () => {
  it("goes back with a button when given onBack", () => {
    const onBack = vi.fn();
    render(<TopBar title="สร้างทริป" onBack={onBack} />);
    fireEvent.click(screen.getByRole("button", { name: "ย้อนกลับ" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("prefers a link when given backHref, and has no back without either", () => {
    const { unmount } = render(<TopBar title="สร้างทริป" backHref="/" onBack={vi.fn()} />);
    expect(screen.getByRole("link", { name: "ย้อนกลับ" }).getAttribute("href")).toBe("/");
    expect(screen.queryByRole("button", { name: "ย้อนกลับ" })).toBeNull();
    unmount();
    render(<TopBar title="ทริปของฉัน" />);
    expect(screen.queryByLabelText("ย้อนกลับ")).toBeNull();
  });
});
