import { describe, expect, it } from "vitest";
import { bangkokToday, isCalendarDate, tripGroup, tripPhase, tripPhaseInfo } from "./trip-phase";

describe("isCalendarDate", () => {
  it("accepts real YYYY-MM-DD dates only", () => {
    expect(isCalendarDate("2027-04-03")).toBe(true);
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2027-02-29")).toBe(false);
    expect(isCalendarDate("2027-13-01")).toBe(false);
    expect(isCalendarDate("2027-4-3")).toBe(false);
    expect(isCalendarDate("2027-04-03T00:00:00Z")).toBe(false);
  });
});

describe("bangkokToday", () => {
  it("uses the Bangkok calendar day (UTC+7)", () => {
    expect(bangkokToday(new Date("2027-04-02T16:59:59Z"))).toBe("2027-04-02");
    expect(bangkokToday(new Date("2027-04-02T17:00:00Z"))).toBe("2027-04-03");
  });
});

describe("tripPhase", () => {
  const trip = { startDate: "2027-04-03", endDate: "2027-04-07" };

  it("is the Pre-trip phase before the start date", () => {
    expect(tripPhase(trip, "2027-04-02")).toBe("pre-trip");
  });

  it("is the Trip phase from the start date through the end date", () => {
    expect(tripPhase(trip, "2027-04-03")).toBe("trip");
    expect(tripPhase(trip, "2027-04-07")).toBe("trip");
  });

  it("is the Settling phase after the end date", () => {
    expect(tripPhase(trip, "2027-04-08")).toBe("settling");
  });
});

describe("tripGroup", () => {
  const trip = { startDate: "2027-04-03", endDate: "2027-04-07", closedAt: null };

  it("puts Closed Trips under closed whatever the dates", () => {
    expect(tripGroup({ ...trip, closedAt: "2027-05-01T00:00:00Z" }, "2027-04-04")).toBe("closed");
  });

  it("puts Trips in the Pre-trip phase under upcoming", () => {
    expect(tripGroup(trip, "2027-01-01")).toBe("upcoming");
  });

  it("puts the Trip and Settling phases under current", () => {
    expect(tripGroup(trip, "2027-04-05")).toBe("current");
    expect(tripGroup(trip, "2027-06-01")).toBe("current");
  });
});

describe("tripPhaseInfo", () => {
  const trip = { startDate: "2027-04-03", endDate: "2027-04-07", closedAt: null };

  it("counts the days to the start before the Trip", () => {
    expect(tripPhaseInfo(trip, "2027-04-02")).toEqual({ phase: "pre-trip", daysToStart: 1 });
    expect(tripPhaseInfo(trip, "2026-12-04")).toEqual({ phase: "pre-trip", daysToStart: 120 });
  });

  it("numbers the days of the Trip from 1, its last day included", () => {
    expect(tripPhaseInfo(trip, "2027-04-03")).toEqual({ phase: "trip", day: 1, days: 5 });
    expect(tripPhaseInfo(trip, "2027-04-07")).toEqual({ phase: "trip", day: 5, days: 5 });
  });

  it("is Settling after the end date", () => {
    expect(tripPhaseInfo(trip, "2027-04-08")).toEqual({ phase: "settling" });
  });

  it("is Closed whatever the dates, on the Bangkok day it closed", () => {
    expect(tripPhaseInfo({ ...trip, closedAt: "2027-04-20T18:30:00.000Z" }, "2027-04-05")).toEqual({
      phase: "closed",
      closedOn: "2027-04-21",
    });
  });
});
