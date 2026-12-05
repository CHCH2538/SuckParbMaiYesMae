// SUC-30: its own module, so client code can fill placeholders without bundling every catalogue
// (src/strings/index.ts holds them all). The index re-exports it.

/**
 * Fills `{name}` placeholders: format("เหตุผลจาก{name}", { name: "แพร" }). Unknown keys stay as written.
 * `{count|item|items}` picks a word by a number (English plurals, SUC-30): the first form when the value
 * is 1, the second otherwise. Thai never needs it.
 */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g, (match, key: string, one?: string, other?: string) => {
    if (!(key in values)) return match;
    const value = values[key]!;
    if (one === undefined) return String(value);
    return Number(String(value).replaceAll(",", "")) === 1 ? one : (other ?? one);
  });
}
