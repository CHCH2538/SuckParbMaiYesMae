import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STICKERS, STICKER_CATEGORIES, stickerSrc } from "./stickers";

describe("stickers", () => {
  it("has 84 stickers, 14 in each of the six picker tabs", () => {
    expect(STICKERS).toHaveLength(84);
    expect(new Set(STICKERS.map((s) => s.id)).size).toBe(84);
    expect(STICKER_CATEGORIES.map((c) => c.name)).toEqual(["ที่เที่ยว", "ทะเล ภูเขา", "เดินทาง", "ของกิน", "สายลุย", "ปาร์ตี้"]);
    for (const category of STICKER_CATEGORIES) expect(category.stickers).toHaveLength(14);
  });

  it("every sticker has its image in public/", () => {
    for (const sticker of STICKERS) {
      expect(existsSync(join(process.cwd(), "public", stickerSrc(sticker.id)))).toBe(true);
    }
  });
});
