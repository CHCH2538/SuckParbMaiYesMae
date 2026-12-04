import { describe, expect, it } from "vitest";
import { thaiDateLabel } from "./date-label";

describe("thaiDateLabel", () => {
  it("writes a date as Thai day, short month and Buddhist-era year", () => {
    expect(thaiDateLabel("2027-04-03")).toBe("3 เม.ย. 2570");
    expect(thaiDateLabel("2027-01-15")).toBe("15 ม.ค. 2570");
  });

  it("gives nothing for an empty or unreadable value", () => {
    expect(thaiDateLabel("")).toBeUndefined();
    expect(thaiDateLabel("2027-02-30")).toBeUndefined();
  });
});
