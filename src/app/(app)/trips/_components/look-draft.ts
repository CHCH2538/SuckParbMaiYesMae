import { STICKERS } from "@/domain/stickers";
import { suggestTripCode, type CodeState } from "@/domain/trip-code";
import { mixKey, TRIP_THEMES, type TripThemeKey } from "@/domain/trip-theme";
import type { TripLook } from "@/server/data/trips";

/**
 * The look being picked on Create trip (S03) and Trip settings (S17): the code, whether the creator
 * typed it (then it stops following the destination), the colour and the sticker.
 */
export type LookDraft = CodeState & Pick<TripLook, "theme" | "sticker">;

/** The code as typed: A–Z only, upper-cased, 3 letters at most. Typing the suggestion itself follows again. */
export function typeCode(raw: string, destination: string): CodeState {
  const code = raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
  return { code, typed: code !== (suggestTripCode(destination) ?? "") };
}

/** Back to the destination's suggestion (the "ใช้ HND ตามปลายทาง" link). */
export function suggestedCode(destination: string): CodeState {
  return { code: suggestTripCode(destination) ?? "", typed: false };
}

/** สุ่มให้: a random theme and sticker. */
export function shuffleLook(random: () => number = Math.random): Pick<LookDraft, "theme" | "sticker"> {
  const pick = <T>(list: ReadonlyArray<T>): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
  return { theme: { kind: "preset", id: pick(TRIP_THEMES).id }, sticker: pick(STICKERS).id };
}

/** The colour key the design system takes: "mint" or "mix-200-pastel". */
export function themeKey(theme: TripLook["theme"]): TripThemeKey {
  return theme.kind === "preset" ? theme.id : mixKey(theme.hue, theme.tone);
}

export function lookDraftFrom(look: TripLook, destination: string): LookDraft {
  return { ...look, typed: look.code !== (suggestTripCode(destination) ?? "") };
}

export function toTripLook({ code, theme, sticker }: LookDraft): TripLook {
  return { code, theme, sticker };
}
