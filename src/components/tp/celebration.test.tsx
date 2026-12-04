// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { Celebration } from "./celebration";

beforeAll(() => {
  // Reduced motion, so the confetti never runs (jsdom has no canvas).
  window.matchMedia ??= ((query: string) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

describe("Celebration", () => {
  it("draws its confetti under sheets and toasts (z-50), never over an open sheet (B-26)", () => {
    const { container } = render(<Celebration stamp="จ่ายแล้ว" />);
    const canvas = container.querySelector("canvas");
    expect(canvas?.className).toContain("z-40");
    expect(canvas?.className).not.toContain("z-[60]");
  });

  it("has no confetti in its still end frame", () => {
    const { container } = render(<Celebration stamp="จ่ายแล้ว" still />);
    expect(container.querySelector("canvas")).toBeNull();
  });
});
