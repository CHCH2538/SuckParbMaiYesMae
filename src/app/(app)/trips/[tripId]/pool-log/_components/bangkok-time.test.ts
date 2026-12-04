import { describe, expect, it } from "vitest";
import { bangkokDay, formatThaiTime } from "./bangkok-time";

describe("bangkokDay", () => {
  it("takes the day in Thailand (UTC+7)", () => {
    expect(bangkokDay("2027-01-03T16:59:00Z")).toBe("2027-01-03");
    expect(bangkokDay("2027-01-03T17:00:00Z")).toBe("2027-01-04");
  });
});

describe("formatThaiTime", () => {
  it("is the time alone on `today`", () => {
    expect(formatThaiTime("2027-01-15T07:32:00Z", "2027-01-15")).toBe("14:32 น.");
  });

  it("adds the day otherwise", () => {
    expect(formatThaiTime("2027-01-03T02:05:00Z", "2027-01-15")).toBe("3 ม.ค. 09:05 น.");
  });
});
