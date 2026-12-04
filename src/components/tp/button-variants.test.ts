import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MIN_TEXT_CONTRAST, contrastRatio } from "@/domain/trip-theme";
import { buttonVariants } from "./button-variants";

const css = readFileSync(fileURLToPath(new URL("../../app/globals.css", import.meta.url)), "utf8");

/** A raw colour token's value in the Paper (light) block of globals.css. */
function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6});`).exec(css);
  const value = match?.[1];
  if (!value) throw new Error(`no --${name} in globals.css`);
  return value.toUpperCase();
}

describe("LINE buttons (ADR 0004)", () => {
  it("line: navy text on LINE green, at least 4.5:1", () => {
    const classes = buttonVariants({ variant: "line" });
    expect(classes).toContain("bg-line-green");
    expect(classes).toContain("text-on-line-green");
    expect(classes).not.toContain("text-on-line-green-brand");
    expect(token("on-line-green")).toBe(token("navy"));
    expect(contrastRatio(token("on-line-green"), token("line-green"))).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrastRatio(token("on-line-green"), token("line-green"))).toBeCloseTo(8.33, 2);
  });

  it("lineBrand: keeps LINE's white on green, the one known exception (2.26:1)", () => {
    const classes = buttonVariants({ variant: "lineBrand" });
    expect(classes).toContain("bg-line-green");
    expect(classes).toContain("text-on-line-green-brand");
    expect(token("on-line-green-brand")).toBe("#FFFFFF");
    expect(contrastRatio(token("on-line-green-brand"), token("line-green"))).toBeCloseTo(2.26, 2);
  });
});

describe("primary focus ring", () => {
  it("sits clear of the 6px offset block (C-21)", () => {
    expect(buttonVariants({ variant: "primary" })).toContain("focus-visible:outline-offset-[9px]");
  });
});
