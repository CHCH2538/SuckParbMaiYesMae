// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { Link as LinkIcon } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { ResultState } from "./result-state";

afterEach(cleanup);

describe("ResultState", () => {
  it("is a heading, a body and one action, with the glyph hidden from screen readers", () => {
    const { container } = render(
      <ResultState
        icon={LinkIcon}
        tone="error"
        as="h1"
        title="ลิงก์เชิญใช้ไม่ได้แล้ว"
        body="ขอลิงก์ใหม่จากคนสร้างทริปในกลุ่ม LINE"
        action={<button type="button">ไปที่ทริปของฉัน</button>}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "ลิงก์เชิญใช้ไม่ได้แล้ว" })).toBeTruthy();
    // text-pretty: Thai body text never leaves one word alone on its last line (A-41).
    expect(screen.getByText("ขอลิงก์ใหม่จากคนสร้างทริปในกลุ่ม LINE").className).toContain("text-pretty");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    const glyph = container.querySelector("[aria-hidden=true]");
    expect(glyph?.querySelector("i")?.className).toContain("bg-tomato");
  });

  it("defaults to an h2 with a sun disc, and leaves out what it isn't given", () => {
    const { container } = render(<ResultState icon={LinkIcon} title="สร้างทริปแล้ว" glyph="solid" />);
    expect(screen.getByRole("heading", { level: 2, name: "สร้างทริปแล้ว" })).toBeTruthy();
    expect(container.querySelector("i")?.className).toContain("bg-sun");
    expect(container.querySelector("b")?.className).toContain("bg-ink");
    expect(container.querySelector("p")).toBeNull();
  });
});
