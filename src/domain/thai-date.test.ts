import { describe, expect, it } from "vitest";
import { formatThaiDate, formatThaiDateRange } from "./thai-date";

describe("formatThaiDate", () => {
  it("writes day and short month", () => {
    expect(formatThaiDate("2027-04-03")).toBe("3 เม.ย.");
    expect(formatThaiDate("2027-12-31")).toBe("31 ธ.ค.");
  });
});

describe("formatThaiDateRange", () => {
  it("shares the month when both ends are in it", () => {
    expect(formatThaiDateRange("2027-04-03", "2027-04-07")).toBe("3–7 เม.ย.");
  });

  it("names both months across a month end", () => {
    expect(formatThaiDateRange("2027-03-28", "2027-04-02")).toBe("28 มี.ค. – 2 เม.ย.");
  });

  it("adds Buddhist-era years across a year end", () => {
    expect(formatThaiDateRange("2027-12-30", "2028-01-02")).toBe("30 ธ.ค. 2570 – 2 ม.ค. 2571");
  });

  it("shows one day once", () => {
    expect(formatThaiDateRange("2027-04-03", "2027-04-03")).toBe("3 เม.ย.");
  });
});
