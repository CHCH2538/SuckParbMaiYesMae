import { describe, expect, it } from "vitest";
import { getStrings } from "@/strings";
import { REMINDER_MAX_NAMES, collectionReminderCard, type CollectionReminderInput } from "./reminder";

/** Every text a person can read on the card: text, span and button labels, plus altText. NBSP read as a space. */
function readable(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(readable);
  if (typeof node !== "object" || node === null) return [];
  const o = node as Record<string, unknown>;
  const own = ["text", "label", "altText"].flatMap((k) => (typeof o[k] === "string" ? [(o[k] as string).replaceAll(" ", " ")] : []));
  return [...own, ...Object.values(o).flatMap(readable)];
}

/** Every node in the tree, to check properties anywhere in the JSON. */
function nodes(node: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (typeof node !== "object" || node === null) return [];
  const o = node as Record<string, unknown>;
  return [o, ...Object.values(o).flatMap(nodes)];
}

const uris = (node: unknown): string[] =>
  JSON.stringify(node)
    .match(/"uri":"[^"]*"/g)
    ?.map((m) => m.slice(7, -1)) ?? [];

/** Amounts written with commas or a ฿: the only money a group card may carry is the amount per person. */
const amounts = (all: string) => [...all.matchAll(/[−+-]?฿\d[\d,]*(?:\.\d\d)?|\d{1,3}(?:,\d{3})+(?:\.\d\d)?/g)].map((m) => m[0]);

const c3: CollectionReminderInput = {
  tripName: "โตเกียว 5 วัน",
  themeKey: "tomato",
  collectionNumber: 1,
  daysLeft: 3,
  dueDate: "2027-01-15",
  perMemberSatang: 1_000_000,
  paidCount: 4,
  memberCount: 6,
  unpaid: [{ displayName: "กาย" }, { displayName: "นุ่น" }],
  payUrl: "https://liff.line.me/1234567890-AbCdEfGh/t/t1/pay/c1",
};

const card = (over: Partial<CollectionReminderInput> = {}) => collectionReminderCard({ ...c3, ...over });
const contents = (over: Partial<CollectionReminderInput> = {}) => card(over).contents as Record<string, unknown>;

describe("collectionReminderCard (C3)", () => {
  it("matches the ui-v1 C3 example", () => {
    expect(card()).toMatchSnapshot();
  });

  it("says how many days are left, as อีก 3 วัน or พรุ่งนี้", () => {
    expect(readable(contents())).toContain("อีก 3 วันครบกำหนด");
    expect(readable(contents({ daysLeft: 1 }))).toContain("พรุ่งนี้ครบกำหนด");
    expect(readable(contents({ daysLeft: 0 }))).toContain("วันนี้ครบกำหนด");
    expect(() => card({ daysLeft: -1 })).toThrow(RangeError);
    expect(() => card({ daysLeft: 1.5 })).toThrow(RangeError);
  });

  it("has altText that leads with the Trip and the days left, then the count, the names and the amount", () => {
    expect(card().altText).toBe(
      "โตเกียว 5 วัน: อีก 3 วันครบกำหนด · เก็บเงินรอบที่ 1 ภายใน 15 ม.ค. · คนละ ฿10,000 · จ่ายแล้ว 4 จาก 6 คน · ยังไม่จ่าย กาย, นุ่น",
    );
  });

  it("shows the Collection, the due date, the paid count in words, who is unpaid and the amount per person", () => {
    const text = readable(contents());
    expect(text).toContain("ทริปป่วน · โตเกียว 5 วัน");
    expect(text).toContain("เก็บเงินรอบที่ 1 · ภายใน 15 ม.ค.");
    expect(text).toContain("จ่ายแล้ว 4 จาก 6 คน");
    expect(text).toContain("ยังไม่จ่าย · 2 คน");
    expect(text).toContain("กาย, นุ่น");
    expect(text).toContain("คนละ");
    expect(text).toContain("฿10,000");
  });

  it("draws the paid share as a bar, with the count also in words", () => {
    const fill = (over: Partial<CollectionReminderInput>) =>
      nodes(contents(over)).find((n) => n.backgroundColor === "#0A0F2C" && n.height === "10px")?.width;
    expect(fill({})).toBe("67%");
    expect(fill({ paidCount: 0 })).toBeUndefined();
    expect(fill({ paidCount: 6, unpaid: [] })).toBe("100%");
  });

  it("has one button, จ่ายเลย, that opens the pay link", () => {
    expect(readable(contents())).toContain("จ่ายเลย");
    expect(uris(card())).toEqual([c3.payUrl]);
  });

  it("names unpaid Members as plain text: no mention, no user ID, no red label", () => {
    const json = JSON.stringify(card({ unpaid: [{ displayName: "กาย" }, { displayName: "นุ่น (ไม่มี LINE)" }] }));
    expect(json).not.toMatch(/mention|userId|"U[0-9a-f]{32}"|textV2|substitution/);
    expect(json).not.toContain("@");
    // Tomato, the colour the app uses for unpaid chips, is only ever the head (the Trip's own colour).
    const tomato = nodes(contents()).filter((n) => Object.values(n).includes("#FF5A3C"));
    expect(tomato).toEqual([(contents() as { header: unknown }).header]);
  });

  describe("amounts in a group (SUC-16 security review)", () => {
    it("shows only the one amount per person, never a Balance", () => {
      const all = readable(card()).join("\n");
      expect(new Set(amounts(all))).toEqual(new Set(["฿10,000"]));
      expect(all).not.toMatch(/ยอดของ|ได้คืน|ต้องจ่าย|ต้องโอน|ค้างจ่าย|−|\+฿/);
    });

    it("when amounts differ, shows no amount at all and says so", () => {
      const varied = card({ perMemberSatang: undefined });
      const all = readable(varied).join("\n");
      expect(amounts(all)).toEqual([]);
      expect(all).not.toMatch(/฿|คนละ/);
      expect(readable(varied.contents)).toContain("แต่ละคนจ่ายไม่เท่ากัน กดจ่ายเลยเพื่อดูว่าคุณจ่ายเท่าไร");
      expect(varied.altText).toBe(
        "โตเกียว 5 วัน: อีก 3 วันครบกำหนด · เก็บเงินรอบที่ 1 ภายใน 15 ม.ค. · จ่ายแล้ว 4 จาก 6 คน · ยังไม่จ่าย กาย, นุ่น",
      );
    });

    it("shows satang when the amount per person has them", () => {
      expect(readable(contents({ perMemberSatang: 125_050 }))).toContain("฿1,250.50");
    });

    it("refuses amounts that are not whole satang", () => {
      expect(() => card({ perMemberSatang: 10.5 })).toThrow(TypeError);
    });
  });

  it("shows a custom Collection name above the lead, and not the default one twice", () => {
    expect(readable(contents({ collectionName: "ค่าที่พัก" }))[2]).toBe("ค่าที่พัก");
    const plain = readable(contents({ collectionName: "เก็บเงินรอบที่ 1" }));
    expect(plain.filter((t) => t.startsWith("เก็บเงินรอบที่ 1"))).toEqual(["เก็บเงินรอบที่ 1 · ภายใน 15 ม.ค."]);
  });

  it("paints the head in the Trip's colours, and unknown keys in tomato", () => {
    const head = (key: string) => (contents({ themeKey: key }) as { header: { backgroundColor: string } }).header;
    expect(head("cobalt").backgroundColor).toBe("#1F4BFF");
    expect(head("#123456").backgroundColor).toBe("#FF5A3C");
  });

  describe("long lists", () => {
    const twenty = Array.from({ length: 20 }, (_, i) => ({ displayName: `เพื่อน${i + 1}` }));

    it(`with 20 Members and 14 unpaid, names the first ${REMINDER_MAX_NAMES} then "และอีก 6 คน"`, () => {
      const c = card({ memberCount: 20, paidCount: 6, unpaid: twenty.slice(0, 14) });
      const text = readable(c.contents);
      expect(text).toContain("ยังไม่จ่าย · 14 คน");
      expect(text).toContain("จ่ายแล้ว 6 จาก 20 คน");
      expect(text).toContain(`${twenty.slice(0, 8).map((m) => m.displayName).join(", ")} และอีก 6 คน`);
      expect(text.join("\n")).not.toContain("เพื่อน9");
      expect(c.altText).toContain("และอีก 6 คน");
      // The count is muted, so it never reads as one more name.
      const tail = nodes(c.contents).find((n) => n.type === "span" && String(n.text).includes("และอีก"));
      expect(tail?.color).toBe("#4A4F66");
    });

    it("names everyone when only one more would be left over", () => {
      const text = readable(contents({ memberCount: 20, paidCount: 11, unpaid: twenty.slice(0, 9) })).join("\n");
      expect(text).toContain("เพื่อน9");
      expect(text).not.toContain("และอีก");
    });

    it("keeps each name whole and cuts names longer than LINE's 20 characters", () => {
      const long = "ศรีสุนทรวรวิทยาภรณ์มหาสวัสดิ์";
      const c = card({ unpaid: [{ displayName: "Nun K." }, { displayName: long }] });
      const names = nodes(c.contents).find((n) => typeof n.text === "string" && (n.text as string).startsWith("Nun"))!;
      expect(names.wrap).toBe(true);
      // Spaces inside a name do not break; only the ", " between names does.
      expect(names.text).toContain("Nun K.");
      const cut = (names.text as string).split(", ")[1]!;
      expect(cut.endsWith("…")).toBe(true);
      expect([...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(cut)]).toHaveLength(20);
      expect(long.startsWith(cut.slice(0, -1))).toBe(true);
    });

    it("leaves out the unpaid list when nobody is left", () => {
      expect(readable(contents({ paidCount: 6, unpaid: [] })).join("\n")).not.toContain("ยังไม่จ่าย");
    });
  });

  it("keeps altText within LINE's 400 characters", () => {
    const many = Array.from({ length: 40 }, () => ({ displayName: "ส".repeat(30) }));
    expect(String(card({ tripName: "ท".repeat(500), unpaid: many }).altText).length).toBeLessThanOrEqual(400);
  });

  it("uses no text smaller than 13px, in px only", () => {
    const sizes = nodes(card({ unpaid: Array.from({ length: 14 }, (_, i) => ({ displayName: `เพื่อน${i}` })) }))
      .filter((n) => (n.type === "text" || n.type === "span") && "size" in n)
      .map((n) => n.size as string);
    expect(sizes.length).toBeGreaterThan(5);
    for (const size of sizes) {
      expect(size).toMatch(/^\d+px$/);
      expect(Number.parseInt(size, 10)).toBeGreaterThanOrEqual(13);
    }
  });
});

describe("the reminder's language (SUC-30: groups are Thai; a per-Trip setting later passes its own)", () => {
  it("is Thai unless told otherwise", () => {
    expect(collectionReminderCard(c3)).toEqual(collectionReminderCard(c3, "th"));
    expect(readable(collectionReminderCard(c3)).join(" ")).toContain("15 ม.ค.");
  });

  it("can be built in English, dates included", () => {
    const all = readable(collectionReminderCard(c3, "en")).join(" ");
    expect(all).toContain("15 Jan");
    expect(all).not.toContain("ม.ค.");
    expect(all).toContain(getStrings("en").botReminder.pay);
  });
});
