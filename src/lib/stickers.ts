/**
 * The 84 Trip stickers (SUC-34): Fluent 3D emoji by Microsoft, MIT (public/stickers/LICENSE-fluentui-emoji.txt),
 * grouped in the six picker tabs of the Create trip look step (docs/design/ui-v1.html, LOOK_STK).
 * Files: public/stickers/emoji-<id>.webp, 192px WebP. Render with <Sticker id> from @/components/tp.
 */

export const STICKER_CATEGORIES = [
  {
    id: "places",
    name: "ที่เที่ยว",
    stickers: [
      { id: "tokyo_tower", name: "หอคอยโตเกียว" },
      { id: "mount_fuji", name: "ฟูจิ" },
      { id: "japanese_castle", name: "ปราสาทญี่ปุ่น" },
      { id: "shinto_shrine", name: "ศาลเจ้า" },
      { id: "hindu_temple", name: "วัด" },
      { id: "castle", name: "ปราสาท" },
      { id: "statue_of_liberty", name: "เทพีเสรีภาพ" },
      { id: "moai", name: "โมอาย" },
      { id: "ferris_wheel", name: "ชิงช้าสวรรค์" },
      { id: "roller_coaster", name: "รถไฟเหาะ" },
      { id: "cityscape_at_dusk", name: "เมืองยามเย็น" },
      { id: "bridge_at_night", name: "สะพานกลางคืน" },
      { id: "world_map", name: "แผนที่โลก" },
      { id: "globe_showing_asia-australia", name: "ลูกโลก" },
    ],
  },
  {
    id: "nature",
    name: "ทะเล ภูเขา",
    stickers: [
      { id: "desert_island", name: "เกาะ" },
      { id: "beach_with_umbrella", name: "ชายหาด" },
      { id: "water_wave", name: "คลื่น" },
      { id: "palm_tree", name: "ต้นมะพร้าว" },
      { id: "tropical_fish", name: "ปลา" },
      { id: "snow-capped_mountain", name: "ภูเขาหิมะ" },
      { id: "volcano", name: "ภูเขาไฟ" },
      { id: "camping", name: "แคมป์" },
      { id: "national_park", name: "อุทยาน" },
      { id: "sunrise_over_mountains", name: "พระอาทิตย์ขึ้น" },
      { id: "cherry_blossom", name: "ซากุระ" },
      { id: "maple_leaf", name: "ใบเมเปิล" },
      { id: "hot_springs", name: "ออนเซ็น" },
      { id: "snowman", name: "ตุ๊กตาหิมะ" },
    ],
  },
  {
    id: "go",
    name: "เดินทาง",
    stickers: [
      { id: "airplane", name: "เครื่องบิน" },
      { id: "airplane_departure", name: "เครื่องขึ้น" },
      { id: "bullet_train", name: "ชินคันเซ็น" },
      { id: "locomotive", name: "รถไฟ" },
      { id: "ferry", name: "เรือเฟอร์รี่" },
      { id: "sailboat", name: "เรือใบ" },
      { id: "speedboat", name: "สปีดโบ๊ท" },
      { id: "sport_utility_vehicle", name: "รถ SUV" },
      { id: "minibus", name: "รถตู้" },
      { id: "auto_rickshaw", name: "ตุ๊กตุ๊ก" },
      { id: "motor_scooter", name: "มอเตอร์ไซค์" },
      { id: "bicycle", name: "จักรยาน" },
      { id: "luggage", name: "กระเป๋าเดินทาง" },
      { id: "backpack", name: "เป้" },
    ],
  },
  {
    id: "food",
    name: "ของกิน",
    stickers: [
      { id: "steaming_bowl", name: "ราเมง" },
      { id: "sushi", name: "ซูชิ" },
      { id: "dumpling", name: "เกี๊ยว" },
      { id: "curry_rice", name: "ข้าวแกง" },
      { id: "pot_of_food", name: "หม้อไฟ" },
      { id: "rice_ball", name: "ข้าวปั้น" },
      { id: "dango", name: "ดังโงะ" },
      { id: "shaved_ice", name: "น้ำแข็งไส" },
      { id: "mango", name: "มะม่วง" },
      { id: "coconut", name: "มะพร้าว" },
      { id: "bubble_tea", name: "ชานม" },
      { id: "tropical_drink", name: "ค็อกเทลผลไม้" },
      { id: "clinking_beer_mugs", name: "ชนแก้ว" },
      { id: "cocktail_glass", name: "ค็อกเทล" },
    ],
  },
  {
    id: "do",
    name: "สายลุย",
    stickers: [
      { id: "camera_with_flash", name: "กล้อง" },
      { id: "diving_mask", name: "ดำน้ำ" },
      { id: "skier", name: "สกี" },
      { id: "hiking_boot", name: "เดินป่า" },
      { id: "fishing_pole", name: "ตกปลา" },
      { id: "canoe", name: "พายเรือ" },
      { id: "kite", name: "ว่าว" },
      { id: "microphone", name: "คาราโอเกะ" },
      { id: "video_game", name: "เกม" },
      { id: "performing_arts", name: "ละคร" },
      { id: "sunglasses", name: "แว่นกันแดด" },
      { id: "bikini", name: "ชุดว่ายน้ำ" },
      { id: "shopping_bags", name: "ช้อปปิ้ง" },
      { id: "admission_tickets", name: "ตั๋ว" },
    ],
  },
  {
    id: "fun",
    name: "ปาร์ตี้",
    stickers: [
      { id: "party_popper", name: "ปาร์ตี้" },
      { id: "confetti_ball", name: "คอนเฟตติ" },
      { id: "fireworks", name: "พลุ" },
      { id: "birthday_cake", name: "เค้กวันเกิด" },
      { id: "wrapped_gift", name: "ของขวัญ" },
      { id: "red_paper_lantern", name: "โคมแดง" },
      { id: "partying_face", name: "หน้าปาร์ตี้" },
      { id: "smiling_face_with_sunglasses", name: "หน้าเท่" },
      { id: "star-struck", name: "ตาเป็นดาว" },
      { id: "ghost", name: "ผี" },
      { id: "unicorn", name: "ยูนิคอร์น" },
      { id: "cat_face", name: "แมว" },
      { id: "panda", name: "แพนด้า" },
      { id: "money_with_wings", name: "เงินบิน" },
    ],
  },
] as const;

export type StickerCategory = (typeof STICKER_CATEGORIES)[number];
export type StickerCategoryId = StickerCategory["id"];
export type StickerId = StickerCategory["stickers"][number]["id"];

export type Sticker = {
  id: StickerId;
  /** Thai name: the picker's accessible label. */
  name: string;
  category: StickerCategoryId;
};

/** All 84 stickers, in picker order. */
export const STICKERS: ReadonlyArray<Sticker> = STICKER_CATEGORIES.flatMap((category) =>
  category.stickers.map((s) => ({ id: s.id, name: s.name, category: category.id })),
);

/** The public path of a sticker image. */
export function stickerSrc(id: StickerId): string {
  return `/stickers/emoji-${id}.webp`;
}
