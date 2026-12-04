import { describe, expect, it } from "vitest";
import {
  MIN_CODE_CONTRAST,
  MIN_TEXT_CONTRAST,
  THEME_FAMILIES,
  TONES,
  TRIP_THEMES,
  contrastRatio,
  getTripTheme,
  hslToHex,
  isTripThemeKey,
  mixKey,
  mixTheme,
  resolveTripColors,
  themeFromBackground,
  type Tone,
} from "./trip-theme";

describe("contrastRatio", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
    // tokens.json: ink on surface is 16:1
    expect(contrastRatio("#0A0F2C", "#F4EFE6")).toBeGreaterThan(16);
  });
});

describe("TRIP_THEMES", () => {
  it("has 36 themes, 6 in each of 6 families, with unique ids and Thai names", () => {
    expect(TRIP_THEMES).toHaveLength(36);
    expect(new Set(TRIP_THEMES.map((t) => t.id)).size).toBe(36);
    for (const family of THEME_FAMILIES) {
      expect(TRIP_THEMES.filter((t) => t.family === family.id)).toHaveLength(6);
    }
    for (const theme of TRIP_THEMES) expect(theme.name).toMatch(/[฀-๿]/);
  });

  it.each(TRIP_THEMES.map((t) => [t.id, t] as const))("%s: text ≥ 4.5:1 and code ≥ 3:1 on its colour", (_id, theme) => {
    const { bg, fg, mg } = theme.colors;
    expect(contrastRatio(bg, fg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrastRatio(bg, mg)).toBeGreaterThanOrEqual(MIN_CODE_CONTRAST);
  });

  it("falls back to tomato for an unknown id", () => {
    expect(getTripTheme("nope").id).toBe("tomato");
    expect(getTripTheme("forest").colors.bg).toBe("#0F6B47");
  });
});

describe("mixTheme", () => {
  const tones = Object.keys(TONES) as Tone[];
  it.each(tones)("%s: every hue gives text ≥ 4.5:1 and code ≥ 3:1", (tone) => {
    for (let hue = 0; hue < 360; hue++) {
      const { bg, fg, mg, ac } = mixTheme(hue, tone);
      const where = `hue ${hue} ${tone} ${bg}`;
      expect(contrastRatio(bg, fg), where).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      expect(contrastRatio(bg, mg), where).toBeGreaterThanOrEqual(MIN_CODE_CONTRAST);
      expect(ac, where).not.toBe(mg);
    }
  });

  it("keeps the ui-v1 colour when it already passes", () => {
    expect(mixTheme(200, "pastel").bg).toBe(hslToHex(200, 85, 82));
  });

  it("wraps hues outside 0–359", () => {
    expect(mixTheme(-160, "sod")).toEqual(mixTheme(200, "sod"));
  });
});

describe("themeFromBackground", () => {
  it("picks navy text on light colours and cream on dark ones", () => {
    expect(themeFromBackground("#FFE89A").fg).toBe("#0A0F2C");
    expect(themeFromBackground("#111111").fg).toBe("#F4EFE6");
  });
});

describe("resolveTripColors", () => {
  it("maps theme ids and mixer keys to colours computed in code", () => {
    expect(resolveTripColors("mint")).toEqual(getTripTheme("mint").colors);
    expect(resolveTripColors(mixKey(200, "sod"))).toEqual(mixTheme(200, "sod"));
    expect(mixKey(-160, "khem")).toBe("mix-200-khem");
  });

  it.each(["#ff0000", "red; background:url(x)", "mix-400-sod", "mix-20-neon", "", "MINT"])(
    "never passes a stored string through: %j falls back to tomato",
    (key) => {
      expect(isTripThemeKey(key)).toBe(false);
      expect(resolveTripColors(key)).toEqual(getTripTheme("tomato").colors);
    },
  );
});
