import { describe, expect, it } from "vitest";
import { STICKERS } from "@/domain/stickers";
import { TRIP_THEMES } from "@/domain/trip-theme";
import { lookDraftFrom, shuffleLook, suggestedCode, themeKey, toTripLook, typeCode } from "./look-draft";

describe("typeCode", () => {
  it("keeps A–Z only, upper-cased, at most 3 letters, and marks it typed", () => {
    expect(typeCode("b k-k9x", "Tokyo")).toEqual({ code: "BKK", typed: true });
    expect(typeCode("ก1", "Tokyo")).toEqual({ code: "", typed: true });
  });

  it("is not typed when it matches the destination's suggestion, so it follows the destination again", () => {
    expect(typeCode("hnd", "Tokyo")).toEqual({ code: "HND", typed: false });
  });
});

describe("suggestedCode", () => {
  it("goes back to following the destination", () => {
    expect(suggestedCode("มุมไบ")).toEqual({ code: "BOM", typed: false });
    expect(suggestedCode("บ้านเพื่อน")).toEqual({ code: "", typed: false });
  });
});

describe("shuffleLook", () => {
  it("deals a preset theme and a sticker from the pickers", () => {
    expect(shuffleLook(() => 0)).toEqual({ theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" });
    expect(shuffleLook(() => 0.9999)).toEqual({ theme: { kind: "preset", id: "cream" }, sticker: "money_with_wings" });
  });

  it("always deals something real", () => {
    let seed = 0.1234;
    const random = () => (seed = (seed * 9301 + 0.49297) % 1);
    for (let i = 0; i < 200; i++) {
      const { theme, sticker } = shuffleLook(random);
      expect(TRIP_THEMES.some((t) => theme.kind === "preset" && t.id === theme.id)).toBe(true);
      expect(STICKERS.some((s) => s.id === sticker)).toBe(true);
    }
  });
});

describe("themeKey", () => {
  it("is the theme id, or the mixer key for a mixed colour", () => {
    expect(themeKey({ kind: "preset", id: "mint" })).toBe("mint");
    expect(themeKey({ kind: "mix", hue: 200, tone: "pastel" })).toBe("mix-200-pastel");
  });
});

describe("lookDraftFrom and toTripLook", () => {
  const look = { code: "PUA", theme: { kind: "mix", hue: 10, tone: "khem" }, sticker: "moai" } as const;

  it("round-trips a saved look; a code other than the suggestion counts as typed", () => {
    const draft = lookDraftFrom(look, "Easter Island");
    expect(draft.typed).toBe(true);
    expect(toTripLook(draft)).toEqual(look);
    expect(lookDraftFrom({ ...look, code: "HND" }, "Tokyo").typed).toBe(false);
  });
});
