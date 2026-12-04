import { describe, expect, it } from "vitest";
import { helpMessage, joinedMessage, linkedMessage } from "./messages";

const texts = (node: unknown): string[] => {
  if (Array.isArray(node)) return node.flatMap(texts);
  if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    return [...(o.type === "text" && typeof o.text === "string" ? [o.text] : []), ...Object.values(o).flatMap(texts)];
  }
  return [];
};
const actions = (node: unknown): Array<Record<string, unknown>> => {
  if (Array.isArray(node)) return node.flatMap(actions);
  if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    return [...(o.action ? [o.action as Record<string, unknown>] : []), ...Object.values(o).flatMap(actions)];
  }
  return [];
};

const group = helpMessage({ audience: "group", links: { trip: "https://trippuan.example/trips/t1" } });
const chat = helpMessage({ audience: "chat", links: { trips: "https://trippuan.example/" } });

describe("helpMessage (SUC-49)", () => {
  it("lists every keyword as a row that sends the word when tapped", () => {
    for (const message of [group, chat]) {
      const sent = actions(message).filter((a) => a.type === "message").map((a) => a.text);
      expect(sent).toEqual(["กองกลาง", "ใครจ่ายแล้ว", "ยอดของฉัน", "แอป"]);
    }
  });

  it("in a group: Balance is answered in the 1:1 chat, a Slip goes to the Money holder, the Trip opens", () => {
    const all = texts(group);
    expect(all).toContain("ตอบในแชตส่วนตัวกับบอท");
    expect(all).toContain("ส่งรูปสลิปในกลุ่มนี้ บอทส่งให้คนถือเงินตรวจ");
    expect(actions(group).find((a) => a.type === "uri")).toMatchObject({ label: "เปิดทริป", uri: "https://trippuan.example/trips/t1" });
  });

  it("in 1:1: Balance is answered here, and the app opens", () => {
    const all = texts(chat);
    expect(all).toContain("ดูยอดของตัวเอง ตอบในแชตนี้");
    expect(all).toContain("ส่งรูปสลิปในแชตนี้ บอทส่งให้คนถือเงินตรวจ");
    expect(actions(chat).find((a) => a.type === "uri")).toMatchObject({ label: "เปิดแอป" });
  });

  it("carries no money amount", () => {
    for (const message of [group, chat]) expect(JSON.stringify(message)).not.toMatch(/฿|\d+\.\d{2}|บาท/);
  });
});

describe("telling people the help word", () => {
  const tell = "พิมพ์ ทริปป่วน เมื่อไหร่ก็ได้ เพื่อดูว่าบอททำอะไรได้";

  it("is on the welcome card", () => {
    expect(texts(joinedMessage({ newTrip: "https://x/new", linkTrip: "https://x/link" }))).toContain(tell);
  });

  it("is on the linked card", () => {
    const look = { theme: "tangerine", code: "BFF", sticker: "airplane" } as unknown as Parameters<typeof linkedMessage>[0]["look"];
    expect(texts(linkedMessage({ name: "ทริปเพื่อนสนิท", look }, { trip: "https://x/t" }))).toContain(tell);
  });
});
