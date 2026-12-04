// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getStrings } from "@/strings";
import { ColourPicker, hueBand } from "./colour-picker";

afterEach(cleanup);

const t = getStrings();

describe("hueBand", () => {
  it("names the colour of a hue, red wrapping round at both ends", () => {
    expect([0, 14, 15, 44, 45, 69, 70, 164, 165, 194, 195, 224, 225, 254, 255, 289, 290, 334, 335, 359].map(hueBand)).toEqual([
      "red", "red", "orange", "orange", "yellow", "yellow", "green", "green", "teal", "teal",
      "sky", "sky", "blue", "blue", "purple", "purple", "pink", "pink", "red", "red",
    ]);
  });

  it("has a Thai name for every band", () => {
    for (let hue = 0; hue < 360; hue++) expect(t.tripThemes.hues[hueBand(hue)]).toBeTruthy();
  });
});

describe("ColourPicker hue slider (A-24)", () => {
  const renderPicker = (hue = 200) =>
    render(<ColourPicker theme={{ kind: "mix", hue, tone: "sod" }} onChange={vi.fn()} onShuffle={vi.fn()} />);

  it("says the colour and tone in words, not a bare number", () => {
    renderPicker();
    const slider = screen.getByRole("slider", { name: t.createTrip.look.hue });
    expect(slider.getAttribute("aria-valuetext")).toBe("ฟ้า · สด");
    fireEvent.change(slider, { target: { value: "30" } });
    expect(slider.getAttribute("aria-valuetext")).toBe("ส้ม · สด");
  });

  it("is 44px tall to touch, with the colour wheel on the 28px track inside", () => {
    renderPicker();
    const slider = screen.getByRole("slider", { name: t.createTrip.look.hue });
    expect(slider.className).toContain("h-11");
    expect(slider.className).toContain("[&::-webkit-slider-runnable-track]:h-7");
    expect(slider.className).toContain("[&::-moz-range-track]:h-7");
  });
});
