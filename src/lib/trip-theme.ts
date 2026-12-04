/**
 * Trip colours (SUC-34). A Trip is a poster in one colour: 36 themes in 6 families, or any colour from
 * the mixer (hue × สด/พาสเทล/เข้ม). Every theme is four fixed colours, the same in light and dark
 * (a Trip's poster, tile and LINE card look the same everywhere):
 *   bg  the field
 *   fg  text on it: navy or cream, whichever contrasts more; always ≥ 4.5:1 on bg
 *   mg  the giant place code (display size, so large-text 3:1 applies)
 *   ac  accent discs and the primary button's offset block (decorative)
 * Source: docs/design/ui-v1.html (LOOK_TH, thv(), TONES). The rule is written up in docs/design/system/README.md.
 *
 * Store and pass a palette key, never a colour: a theme id ("mint") or a mixer key ("mix-200-sod").
 * resolveTripColors() maps the key to colours computed here, so no colour string from data ever
 * reaches a CSS variable or style attribute.
 */
/** A Trip's four colours: field, text on it, accent discs and button shadow, the giant code. */
export type TripColors = {
  bg: string;
  fg: string;
  ac: string;
  mg: string;
};

const NAVY = "#0A0F2C";
const CREAM = "#F4EFE6";
const SUN = "#FFD84D";
const TOMATO = "#FF5A3C";
const COBALT = "#1F4BFF";
const PINK = "#FF9EC7";
const MINT = "#3ED6A6";

/** WCAG 2 relative luminance of a #RRGGBB colour. */
export function luminance(hex: string): number {
  const channel = (i: number) => {
    const x = parseInt(hex.slice(i, i + 2), 16) / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** HSL (degrees, percent, percent) to #RRGGBB. */
export function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const light = l / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = light - sat * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}

/** Text on a Trip colour must reach this (WCAG AA body text). */
export const MIN_TEXT_CONTRAST = 4.5;
/** The giant code is display-size type: WCAG AA large text. */
export const MIN_CODE_CONTRAST = 3;

const betterText = (bg: string) => (contrastRatio(bg, NAVY) >= contrastRatio(bg, CREAM) ? NAVY : CREAM);

/**
 * Picks fg, mg and ac for a background (ui-v1's thv()), with one addition: if neither navy nor cream
 * reaches 4.5:1, the background's lightness moves away from the text colour in 0.5% steps until it does.
 * ui-v1 left a few mid-tone reds, teals, blues and purples at 4.1–4.5:1.
 */
export function themeFromBackground(background: string): TripColors {
  let bg = background.toUpperCase();
  let fg = betterText(bg);
  if (contrastRatio(bg, fg) < MIN_TEXT_CONTRAST) {
    const [h, s, l0] = hexToHsl(bg);
    const step = fg === NAVY ? 0.5 : -0.5; // navy text: lighten the field; cream text: darken it
    for (let l = l0 + step; l >= 0 && l <= 100; l += step) {
      bg = hslToHex(h, s, l);
      if (contrastRatio(bg, fg) >= MIN_TEXT_CONTRAST) break;
    }
  }
  fg = betterText(bg);
  const mgCandidates = fg === CREAM ? [SUN, PINK, CREAM] : [COBALT, TOMATO, NAVY];
  const mg = mgCandidates.find((c) => contrastRatio(bg, c) >= MIN_CODE_CONTRAST) ?? fg;
  const ac = [SUN, TOMATO, COBALT, PINK, MINT]
    .filter((c) => c !== mg)
    .sort((a, b) => contrastRatio(bg, b) - contrastRatio(bg, a))[0] ?? SUN;
  return { bg, fg, ac, mg };
}

export type ThemeFamily = "red" | "yellow" | "green" | "blue" | "pink" | "neutral";

export type TripTheme = {
  id: string;
  /** The Thai name shown in the colour picker. */
  name: string;
  family: ThemeFamily;
  colors: TripColors;
};

/** The six families, in picker order, with Thai names. */
export const THEME_FAMILIES: ReadonlyArray<{ id: ThemeFamily; name: string }> = [
  { id: "red", name: "แดง ส้ม" },
  { id: "yellow", name: "เหลือง น้ำตาล" },
  { id: "green", name: "เขียว" },
  { id: "blue", name: "ฟ้า น้ำเงิน" },
  { id: "pink", name: "ชมพู ม่วง" },
  { id: "neutral", name: "ขาว ดำ" },
];

// Twelve themes are hand-set in ui-v1 (their CSS classes); the rest come from themeFromBackground().
const set = (bg: string, fg: string, ac: string, mg: string): TripColors => ({ bg, fg, ac, mg });

const RAW: ReadonlyArray<[id: string, name: string, family: ThemeFamily, colors: TripColors | string]> = [
  ["tomato", "ส้ม", "red", set(TOMATO, NAVY, SUN, NAVY)],
  ["tangerine", "แสด", "red", set("#FF8A1F", NAVY, COBALT, NAVY)],
  ["coral", "ปะการัง", "red", "#FF7A6B"],
  ["scarlet", "แดงสด", "red", "#E8202A"],
  ["brick", "อิฐ", "red", "#A8361F"],
  ["peach", "พีช", "red", "#FFB38A"],
  ["sun", "เหลือง", "yellow", set(SUN, NAVY, TOMATO, COBALT)],
  ["lime", "มะนาว", "yellow", set("#C6F432", NAVY, COBALT, NAVY)],
  ["mustard", "มัสตาร์ด", "yellow", "#E3A812"],
  ["butter", "เนย", "yellow", "#FFE89A"],
  ["olive", "มะกอก", "yellow", "#5E6A12"],
  ["cocoa", "โกโก้", "yellow", "#5A3A22"],
  ["mint", "มิ้นท์", "green", set(MINT, NAVY, COBALT, NAVY)],
  ["forest", "เขียวป่า", "green", set("#0F6B47", CREAM, SUN, SUN)],
  ["emerald", "มรกต", "green", "#00A36C"],
  ["sage", "เสจ", "green", "#A9C8A0"],
  ["teal", "เขียวหัวเป็ด", "green", "#0E7C7B"],
  ["seafoam", "ฟองทะเล", "green", "#9FE7D3"],
  ["cobalt", "น้ำเงิน", "blue", set(COBALT, "#FFFFFF", SUN, SUN)],
  ["navy", "กรมท่า", "blue", set(NAVY, CREAM, TOMATO, SUN)],
  ["sky", "ฟ้า", "blue", set("#8FD3FF", NAVY, TOMATO, COBALT)],
  ["ocean", "มหาสมุทร", "blue", "#0B5FA5"],
  ["turquoise", "เทอร์ควอยซ์", "blue", "#22C3D6"],
  ["ice", "น้ำแข็ง", "blue", "#CFE9FF"],
  ["pink", "ชมพู", "pink", set(PINK, NAVY, COBALT, NAVY)],
  ["grape", "ม่วง", "pink", set("#6A3FD8", CREAM, PINK, SUN)],
  ["berry", "เบอร์รี่", "pink", set("#B3123F", CREAM, SUN, PINK)],
  ["magenta", "บานเย็น", "pink", "#E0218A"],
  ["lilac", "ไลแลค", "pink", "#C9B3FF"],
  ["blush", "ชมพูนม", "pink", "#FFD3DE"],
  ["ink", "ดำ", "neutral", "#111111"],
  ["charcoal", "ถ่าน", "neutral", "#3A3D46"],
  ["stone", "หิน", "neutral", "#B9B2A5"],
  ["sand", "ทราย", "neutral", "#E6D3B3"],
  ["silver", "เงิน", "neutral", "#D7DCE3"],
  ["cream", "ครีม", "neutral", "#FFFDF7"],
];

/** All 36 Trip themes, in picker order (6 families × 6). */
export const TRIP_THEMES: ReadonlyArray<TripTheme> = RAW.map(([id, name, family, colors]) => ({
  id,
  name,
  family,
  colors: typeof colors === "string" ? themeFromBackground(colors) : colors,
}));

export type TripThemeId = (typeof RAW)[number][0];

const BY_ID = new Map(TRIP_THEMES.map((t) => [t.id, t]));

/** A theme by id; falls back to tomato for unknown ids (e.g. one removed later). */
export function getTripTheme(id: string): TripTheme {
  return BY_ID.get(id) ?? (BY_ID.get("tomato") as TripTheme);
}

/** The mixer's three tones: saturation and lightness per tone, from ui-v1. */
export const TONES = {
  sod: { name: "สด", s: 90, l: 55 },
  pastel: { name: "พาสเทล", s: 85, l: 82 },
  khem: { name: "เข้ม", s: 70, l: 28 },
} as const;

export type Tone = keyof typeof TONES;

/** Any colour from the mixer: a hue (0–359) in one of three tones, with fg/ac/mg picked for contrast. */
export function mixTheme(hue: number, tone: Tone): TripColors {
  const { s, l } = TONES[tone];
  const h = ((Math.round(hue) % 360) + 360) % 360;
  return themeFromBackground(hslToHex(h, s, l));
}

/** A stored Trip colour: a theme id, or a mixer key `mix-<hue 0–359>-<tone>`. */
export type TripThemeKey = TripThemeId | `mix-${number}-${Tone}`;

const MIX_KEY = /^mix-(\d{1,3})-(sod|pastel|khem)$/;

/** The key to store for a mixer colour. */
export function mixKey(hue: number, tone: Tone): TripThemeKey {
  const h = ((Math.round(hue) % 360) + 360) % 360;
  return `mix-${h}-${tone}`;
}

/** True when a stored string is a key this code knows. */
export function isTripThemeKey(key: string): key is TripThemeKey {
  if (BY_ID.has(key)) return true;
  const match = MIX_KEY.exec(key);
  return match !== null && Number(match[1]) < 360;
}

/**
 * Colours for a stored key. Unknown or malformed keys fall back to tomato, so whatever is in the
 * database, only colours computed in this file are ever rendered.
 */
export function resolveTripColors(key: string): TripColors {
  const theme = BY_ID.get(key);
  if (theme) return theme.colors;
  const match = MIX_KEY.exec(key);
  if (match && Number(match[1]) < 360) return mixTheme(Number(match[1]), match[2] as Tone);
  return getTripTheme("tomato").colors;
}
