import { describe, expect, it } from "vitest";
import type { Satang } from "@/domain/money";
import { settlementProgressShareText } from "./share-text";
import type { SettlementTransfer } from "./types";

const member = (memberId: string, displayName: string) => ({ kind: "member" as const, memberId, displayName, isMe: false });
const transfer = (from: string, to: string, satang: number, status: SettlementTransfer["status"]): SettlementTransfer => ({
  transferId: `${from}-${to}`,
  from: member(from, from),
  to: member(to, to),
  satang: satang as Satang,
  status,
  receivedAt: status === "received" ? "2027-01-13T04:00:00.000Z" : undefined,
  receiverHasPromptPay: true,
  href: `/trips/t1/settlement?transfer=${from}-${to}`,
});

describe("settlementProgressShareText (C7 progress, sent to the group)", () => {
  const transfers = [
    transfer("แพรวา", "กายสิทธิ์", 70_000, "received"),
    transfer("ต้นกล้า", "กายสิทธิ์", 20_050, "sent"),
    transfer("ต้นกล้า", "มิ้นท์ตรา", 10_000, "todo"),
  ];
  const text = settlementProgressShareText({ tripName: "เชียงใหม่", transfers, url: "https://trippuan.example/trips/t1/settlement" });

  it("counts received transfers of all of them, with the Trip's name and the link", () => {
    expect(text).toContain("เชียงใหม่");
    expect(text).toContain("1 จาก 3");
    expect(text).toContain("https://trippuan.example/trips/t1/settlement");
  });

  it("carries no amount and no Member: nothing that gives away one person's figure", () => {
    expect(text).not.toContain("฿");
    for (const figure of ["700", "200.50", "200", "100", "70,000", "20,050", "10,000"]) expect(text).not.toContain(figure);
    for (const name of ["แพรวา", "กายสิทธิ์", "ต้นกล้า", "มิ้นท์ตรา"]) expect(text).not.toContain(name);
  });

  it("says when every transfer is received", () => {
    const done = settlementProgressShareText({ tripName: "เชียงใหม่", transfers: transfers.map((t) => ({ ...t, status: "received" as const })), url: "u" });
    expect(done).toContain("ครบ");
    expect(done).not.toContain("฿");
  });
});
