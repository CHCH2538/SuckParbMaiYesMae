/**
 * The 84 Trip stickers (SUC-34): Fluent 3D emoji by Microsoft, MIT (public/stickers/LICENSE-fluentui-emoji.txt),
 * grouped in the six picker tabs of the Create trip look step (docs/design/ui-v1.html, LOOK_STK).
 * Files: public/stickers/emoji-<id>.webp, 192px WebP. Render with <Sticker id> from @/components/tp.
 * Domain keeps ids only; the Thai names (picker labels) live in src/strings/th/stickers.ts.
 */

export const STICKER_CATEGORIES = [
  {
    id: "places",
    stickers: [
      "tokyo_tower",
      "mount_fuji",
      "japanese_castle",
      "shinto_shrine",
      "hindu_temple",
      "castle",
      "statue_of_liberty",
      "moai",
      "ferris_wheel",
      "roller_coaster",
      "cityscape_at_dusk",
      "bridge_at_night",
      "world_map",
      "globe_showing_asia-australia",
    ],
  },
  {
    id: "nature",
    stickers: [
      "desert_island",
      "beach_with_umbrella",
      "water_wave",
      "palm_tree",
      "tropical_fish",
      "snow-capped_mountain",
      "volcano",
      "camping",
      "national_park",
      "sunrise_over_mountains",
      "cherry_blossom",
      "maple_leaf",
      "hot_springs",
      "snowman",
    ],
  },
  {
    id: "go",
    stickers: [
      "airplane",
      "airplane_departure",
      "bullet_train",
      "locomotive",
      "ferry",
      "sailboat",
      "speedboat",
      "sport_utility_vehicle",
      "minibus",
      "auto_rickshaw",
      "motor_scooter",
      "bicycle",
      "luggage",
      "backpack",
    ],
  },
  {
    id: "food",
    stickers: [
      "steaming_bowl",
      "sushi",
      "dumpling",
      "curry_rice",
      "pot_of_food",
      "rice_ball",
      "dango",
      "shaved_ice",
      "mango",
      "coconut",
      "bubble_tea",
      "tropical_drink",
      "clinking_beer_mugs",
      "cocktail_glass",
    ],
  },
  {
    id: "do",
    stickers: [
      "camera_with_flash",
      "diving_mask",
      "skier",
      "hiking_boot",
      "fishing_pole",
      "canoe",
      "kite",
      "microphone",
      "video_game",
      "performing_arts",
      "sunglasses",
      "bikini",
      "shopping_bags",
      "admission_tickets",
    ],
  },
  {
    id: "fun",
    stickers: [
      "party_popper",
      "confetti_ball",
      "fireworks",
      "birthday_cake",
      "wrapped_gift",
      "red_paper_lantern",
      "partying_face",
      "smiling_face_with_sunglasses",
      "star-struck",
      "ghost",
      "unicorn",
      "cat_face",
      "panda",
      "money_with_wings",
    ],
  },
] as const;

export type StickerCategory = (typeof STICKER_CATEGORIES)[number];
export type StickerCategoryId = StickerCategory["id"];
export type StickerId = StickerCategory["stickers"][number];

export type Sticker = {
  id: StickerId;
  category: StickerCategoryId;
};

/** All 84 stickers, in picker order. */
export const STICKERS: ReadonlyArray<Sticker> = STICKER_CATEGORIES.flatMap((category) =>
  category.stickers.map((id) => ({ id, category: category.id })),
);

/** The public path of a sticker image. */
export function stickerSrc(id: StickerId): string {
  return `/stickers/emoji-${id}.webp`;
}
