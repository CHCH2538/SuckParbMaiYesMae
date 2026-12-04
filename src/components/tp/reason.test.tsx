// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Reason } from "./reason";

afterEach(cleanup);

describe("Reason", () => {
  it("shows who wrote it, with their avatar", () => {
    const { container } = render(<Reason name="แพร" text="รูปไม่ชัด" />);
    expect(container.textContent).toContain("เหตุผลจากแพร (คนถือเงิน)");
    expect(container.textContent).toContain("“รูปไม่ชัด”");
    expect(container.querySelector(".tp-av")).not.toBeNull();
  });

  it("draws no avatar when nobody is known, and the words take the whole width", () => {
    const { container } = render(<Reason name=" " heading="เหตุผล" text="รูปไม่ชัด" />);
    expect(container.querySelector(".tp-av")).toBeNull();
    expect(container.firstElementChild!.className).toContain("grid-cols-1");
    expect(container.textContent).toBe("เหตุผล“รูปไม่ชัด”");
  });
});
