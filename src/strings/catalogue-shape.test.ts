import { describe, expect, it } from "vitest";
import { locales, type Locale, type Strings } from ".";

/** The English catalogue once src/strings/en/ is in `locales` (SUC-30, suc-30-english); until then the check waits. */
const english = (locales as Partial<Record<Locale, Strings>>).en;

/** `{name}` and plural `{count|Member|Members}` both give the key name only. */
function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\{(\w+)(?:\|[^{}]*)?\}/g)].map((m) => m[1]!))].sort();
}

/**
 * Where `other` doesn't match `base`: a key missing on either side, an array of another length,
 * text against a non-text, or a different set of placeholder names.
 */
function shapeProblems(base: unknown, other: unknown, path = ""): string[] {
  const here = path || "(root)";
  if (typeof base === "string" || typeof other === "string") {
    if (typeof base !== "string" || typeof other !== "string") return [`${here}: text vs not text`];
    const a = placeholders(base).join(",");
    const b = placeholders(other).join(",");
    return a === b ? [] : [`${here}: placeholders {${a}} vs {${b}}`];
  }
  if (Array.isArray(base) !== Array.isArray(other)) return [`${here}: list vs not list`];
  if (Array.isArray(base) && Array.isArray(other) && base.length !== other.length) {
    return [`${here}: ${base.length} items vs ${other.length}`];
  }
  const a = base as Record<string, unknown>;
  const b = other as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].flatMap((key) => {
    const at = path ? `${path}.${key}` : key;
    if (!(key in a)) return [`${at}: only in the other language`];
    if (!(key in b)) return [`${at}: missing`];
    return shapeProblems(a[key], b[key], at);
  });
}

describe("catalogue shape", () => {
  it.skipIf(!english)("English has every Thai key, list length and placeholder name", () => {
    expect(shapeProblems(locales.th, english)).toEqual([]);
  });

  it("flags a missing key, an extra key, a list of another length and a changed placeholder", () => {
    const th = { a: { b: "{name} จ่าย", c: "x" }, days: ["อา.", "จ."], n: "{count} คน" };
    const en = { a: { b: "{who} paid", d: "y" }, days: ["Sun"], n: "{count} {count|person|people}" };
    expect(shapeProblems(th, en)).toEqual([
      "a.b: placeholders {name} vs {who}",
      "a.c: missing",
      "a.d: only in the other language",
      "days: 2 items vs 1",
    ]);
  });
});
