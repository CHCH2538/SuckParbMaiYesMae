import { describe, expect, it } from "vitest";
import { collectionShareText } from "./share-text";

const base = { name: "เก็บเงินรอบที่ 1", dueDate: "2027-01-15", payUrl: "https://example.test/trips/t1/collections/c1/pay" };

describe("collectionShareText", () => {
  it("gives the amount per person when everyone who pays owes the same (exempt Members aside)", () => {
    expect(collectionShareText({ ...base, owedSatang: [1000000, 0, 1000000] })).toBe(
      "เก็บเงินรอบที่ 1\n฿10,000 ต่อคน · ภายใน 15 ม.ค.\nกดจ่ายได้เลย https://example.test/trips/t1/collections/c1/pay",
    );
  });

  it("leaves amounts out when they differ per Member, so nobody's own amount reaches the group", () => {
    const text = collectionShareText({ ...base, owedSatang: [1000000, 500050] });
    expect(text).toBe("เก็บเงินรอบที่ 1\nภายใน 15 ม.ค.\nกดจ่ายได้เลย https://example.test/trips/t1/collections/c1/pay");
    expect(text).not.toContain("฿");
  });

  it("leaves the amount out when only one Member owes: it would be theirs (SUC-55)", () => {
    const text = collectionShareText({ ...base, owedSatang: [0, 180000, 0] });
    expect(text).toBe("เก็บเงินรอบที่ 1\nภายใน 15 ม.ค.\nกดจ่ายได้เลย https://example.test/trips/t1/collections/c1/pay");
  });
});
