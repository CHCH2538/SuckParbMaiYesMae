import { describe, expect, it } from "vitest";
import { formatThaiDate } from "@/domain/thai-date";
import { formatThaiTime } from "./format-time";

describe("formatThaiTime", () => {
  it("shows only the time on today, in Thailand", () => {
    expect(formatThaiTime("2027-01-15T07:32:00Z", "2027-01-15")).toBe("14:32 น.");
  });

  it("adds the day on any other day", () => {
    expect(formatThaiTime("2027-01-03T07:32:00Z", "2027-01-15")).toBe(`${formatThaiDate("2027-01-03")} 14:32 น.`);
  });

  it("uses the Bangkok day, not the UTC day", () => {
    // 18:30 UTC on the 14th is 01:30 on the 15th in Bangkok.
    expect(formatThaiTime("2027-01-14T18:30:00Z", "2027-01-15")).toBe("01:30 น.");
  });

  it("writes midnight as 00", () => {
    expect(formatThaiTime("2027-01-14T17:05:00Z", "2027-01-15")).toBe("00:05 น.");
  });
});
