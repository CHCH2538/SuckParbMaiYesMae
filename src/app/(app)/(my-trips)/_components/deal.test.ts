import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEAL_CAP, DEAL_STEP_MS, dealt } from "./deal";

const css = readFileSync(new URL("./my-trips.module.css", import.meta.url), "utf8");

describe("dealt (My Trips cascade)", () => {
  it("gives each tile its place in the deal as --i, with the module class", () => {
    expect(dealt(0).style).toEqual({ "--i": 0 });
    expect(dealt(3).style).toEqual({ "--i": 3 });
    expect(dealt(3).className).toBeTruthy();
  });

  it("caps the stagger: tiles past the sixth arrive with the last group, within 300ms", () => {
    expect(dealt(DEAL_CAP).style).toEqual({ "--i": DEAL_CAP });
    expect(dealt(12).style).toEqual({ "--i": DEAL_CAP });
    expect(dealt(-1).style).toEqual({ "--i": 0 });
    expect(DEAL_CAP * DEAL_STEP_MS).toBeLessThanOrEqual(300);
  });

  it("only moves with motion allowed, and only transform and opacity", () => {
    // The whole rule sits inside no-preference, so under reduced motion the tile simply is there.
    const rule = css.indexOf(".dealt");
    expect(css.lastIndexOf("@media (prefers-reduced-motion: no-preference)", rule)).toBeGreaterThanOrEqual(0);
    expect(css).toContain(`calc(var(--i, 0) * ${DEAL_STEP_MS}ms)`);
    expect(css).toContain("cubic-bezier(0.23, 1, 0.32, 1)");
    const keyframes = css.slice(css.indexOf("@keyframes"));
    const properties = [...keyframes.matchAll(/^\s*([a-z-]+):/gm)].map((m) => m[1]);
    expect(new Set(properties)).toEqual(new Set(["opacity", "transform"]));
  });
});
