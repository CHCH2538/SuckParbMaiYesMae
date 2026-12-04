// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getStrings } from "@/strings";
import { Skeleton, SkeletonStatus, SkeletonTopBar } from "./skeleton";

afterEach(cleanup);

describe("Skeleton", () => {
  it("is hidden from screen readers and pulses only when motion is allowed", () => {
    const { container } = render(<Skeleton className="h-3" />);
    const bone = container.firstElementChild!;
    expect(bone.getAttribute("aria-hidden")).toBe("true");
    expect(bone.className).toContain("motion-safe:animate-pulse");
    expect(bone.className).not.toMatch(/(^|\s)animate-pulse/);
  });

  it("rounds for avatars and chips", () => {
    const { container } = render(<Skeleton shape="round" className="size-11" />);
    expect(container.firstElementChild!.className).toContain("rounded-full");
  });
});

describe("SkeletonStatus", () => {
  it("says กำลังโหลด… once, in a status, and hides the bones", () => {
    render(
      <SkeletonStatus>
        <Skeleton />
        <Skeleton />
      </SkeletonStatus>,
    );
    const status = screen.getByRole("status", { name: getStrings().errors.loading });
    expect(status.textContent).toBe(getStrings().errors.loading);
    expect(status.querySelector(".sr-only")?.textContent).toBe("กำลังโหลด…");
    expect(status.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });

  it("takes a screen's own label", () => {
    render(<SkeletonStatus label="กำลังโหลดทริป">{null}</SkeletonStatus>);
    expect(screen.getByRole("status", { name: "กำลังโหลดทริป" })).toBeTruthy();
  });
});

describe("SkeletonTopBar", () => {
  it("keeps a known title as the h1, with the back button's place held but not focusable", () => {
    const { container } = render(<SkeletonTopBar title="บันทึกกองกลาง" />);
    expect(screen.getByRole("heading", { level: 1, name: "บันทึกกองกลาง" })).toBeTruthy();
    expect(container.querySelector("a, button")).toBeNull();
  });

  it("shows a title bone when the title is data", () => {
    render(<SkeletonTopBar />);
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
