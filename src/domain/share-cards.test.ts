import { describe, expect, it } from "vitest";
import { collectionStartedCard, tripInviteCard } from "./share-cards";

/** Every text a person can read on the card: text, span and button labels, plus altText. */
function readable(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(readable);
  if (typeof node !== "object" || node === null) return [];
  const o = node as Record<string, unknown>;
  const own = ["text", "label", "altText"].flatMap((k) => (typeof o[k] === "string" ? [o[k] as string] : []));
  return [...own, ...Object.values(o).flatMap(readable)];
}

const uris = (node: unknown): string[] =>
  JSON.stringify(node)
    .match(/"uri":"[^"]*"/g)
    ?.map((m) => m.slice(7, -1)) ?? [];

const c2 = {
  tripName: "โตเกียว 5 วัน",
  themeKey: "tomato",
  collectionNumber: 1,
  perMemberSatang: 1_000_000,
  totalSatang: 6_000_000,
  memberCount: 6,
  dueDate: "2027-01-15",
  payUrl: "https://liff.line.me/1234567890-AbCdEfGh/trips/t1/collections/c1/pay",
};

describe("collectionStartedCard (C2)", () => {
  it("is a Flex message with altText that says which Trip, how much each and when", () => {
    const card = collectionStartedCard(c2);
    expect(card.type).toBe("flex");
    expect(card.altText).toBe("โตเกียว 5 วัน: เริ่มเก็บเงินรอบที่ 1 · คนละ ฿10,000 · ภายใน 15 ม.ค.");
  });

  it("shows the news, the amount per person, the due date and the total, as ui-v1 C2 does", () => {
    const text = readable(collectionStartedCard(c2).contents);
    expect(text).toContain("ทริปป่วน · โตเกียว 5 วัน");
    expect(text).toContain("เริ่มเก็บเงินรอบที่ 1");
    expect(text).toContain("10,000");
    expect(text).toContain("ต่อคน");
    expect(text).toContain("15 ม.ค.");
    expect(text).toContain("฿60,000 จาก 6 คน");
  });

  it("has one button, จ่ายเลย, that opens the pay link", () => {
    const card = collectionStartedCard(c2);
    expect(readable(card.contents)).toContain("จ่ายเลย");
    expect(uris(card)).toEqual([c2.payUrl]);
  });

  it("never shows a Balance: the only amounts are the per-person amount and the total (SUC-42 owner rule)", () => {
    const card = collectionStartedCard(c2);
    const all = readable(card).join("\n");
    // The big amount draws ฿ and the digits as separate spans, so look at digits after ฿ or alone.
    const amounts = [...all.matchAll(/[−+-]?฿?\d[\d,]*(?:\.\d\d)?/g)].map((m) => m[0]);
    expect(new Set(amounts.filter((a) => a.includes(",")))).toEqual(new Set(["฿10,000", "10,000", "฿60,000"]));
    expect(all).not.toMatch(/ยอดของ|ได้คืน|ต้องจ่าย|ต้องโอน|ค้างจ่าย|−|\+฿/);
  });

  it("without one amount for everyone, leaves out the big amount and the per-person part of altText", () => {
    const card = collectionStartedCard({ ...c2, perMemberSatang: undefined });
    expect(card.altText).toBe("โตเกียว 5 วัน: เริ่มเก็บเงินรอบที่ 1 · ภายใน 15 ม.ค.");
    const text = readable(card.contents);
    expect(text).not.toContain("ต่อคน");
    expect(text).toContain("แต่ละคนจ่ายไม่เท่ากัน กดจ่ายเลยเพื่อดูว่าคุณจ่ายเท่าไร");
    expect(text).toContain("฿60,000 จาก 6 คน");
  });

  it("with one Member owing, shows no amount at all: no big amount, no total, none in altText (SUC-55)", () => {
    // A top-up for one Member: even a caller that passes the amount gets a card without it.
    const card = collectionStartedCard({ ...c2, perMemberSatang: 180_000, totalSatang: 180_000, memberCount: 1 });
    expect(card.altText).toBe("โตเกียว 5 วัน: เริ่มเก็บเงินรอบที่ 1 · ภายใน 15 ม.ค.");
    const all = readable(card).join("\n");
    expect(all).not.toMatch(/฿|1,800|ต่อคน|รวม|จาก 1 คน/);
    expect(all).toContain("แต่ละคนจ่ายไม่เท่ากัน กดจ่ายเลยเพื่อดูว่าคุณจ่ายเท่าไร");
    expect(all).toContain("15 ม.ค.");
    expect(uris(card)).toEqual([c2.payUrl]);
  });

  it("with 2 Members owing the same, still shows the amount and the total", () => {
    const text = readable(collectionStartedCard({ ...c2, totalSatang: 2_000_000, memberCount: 2 }));
    expect(text).toContain("10,000");
    expect(text).toContain("฿20,000 จาก 2 คน");
  });

  it("shows a custom Collection name under the news, and not the default one", () => {
    const named = readable(collectionStartedCard({ ...c2, collectionName: "ค่าที่พัก" }).contents);
    expect(named).toContain("ค่าที่พัก");
    const plain = readable(collectionStartedCard({ ...c2, collectionName: "เก็บเงินรอบที่ 1" }).contents);
    expect(plain.filter((t) => t === "เก็บเงินรอบที่ 1")).toEqual([]);
  });

  it("shows satang when the amount has them", () => {
    const text = readable(collectionStartedCard({ ...c2, perMemberSatang: 125_050, totalSatang: 750_300 }));
    expect(text).toContain("1,250.50");
    expect(text).toContain("฿7,503 จาก 6 คน");
  });

  it("paints the head in the Trip's colours, and unknown keys in tomato", () => {
    const head = (key: string) => (collectionStartedCard({ ...c2, themeKey: key }).contents as { header: { backgroundColor: string } }).header;
    expect(head("cobalt").backgroundColor).toBe("#1F4BFF");
    expect(head("#123456").backgroundColor).toBe("#FF5A3C");
  });

  it("keeps altText within LINE's 400 characters", () => {
    const card = collectionStartedCard({ ...c2, tripName: "ท".repeat(500) });
    expect(card.altText.length).toBeLessThanOrEqual(400);
  });

  it("refuses amounts that are not whole satang", () => {
    expect(() => collectionStartedCard({ ...c2, perMemberSatang: 10.5 })).toThrow(TypeError);
  });
});

const c1 = {
  tripName: "โตเกียว 5 วัน",
  themeKey: "tomato",
  inviterName: "ต้น",
  destination: "โตเกียว",
  startDate: "2027-04-03",
  endDate: "2027-04-07",
  joinUrl: "https://trippuan.vercel.app/join/abcdefghijklmnopqrstuvwxyz012345",
};

describe("tripInviteCard (C1)", () => {
  it("says who invites to which Trip, where and when, in text and in altText", () => {
    const card = tripInviteCard(c1);
    expect(card.type).toBe("flex");
    expect(card.altText).toBe("ต้นชวนเข้าทริปโตเกียว 5 วัน");
    const text = readable(card.contents);
    expect(text).toContain("ทริปป่วน · โตเกียว 5 วัน");
    expect(text).toContain("ต้นชวนเข้าทริป");
    expect(text).toContain("โตเกียว");
    expect(text).toContain("3–7 เม.ย.");
  });

  it("has one button, เข้าร่วมทริป, that opens the Invite link", () => {
    const card = tripInviteCard(c1);
    expect(readable(card.contents)).toContain("เข้าร่วมทริป");
    expect(uris(card)).toEqual([c1.joinUrl]);
  });

  it("carries no money at all", () => {
    expect(readable(tripInviteCard(c1)).join("\n")).not.toMatch(/฿/);
  });
});
