import { describe, expect, it } from "vitest";
import { followDestination, isTripCode, suggestTripCode } from "./trip-code";

describe("isTripCode", () => {
  it("is exactly three letters A–Z", () => {
    expect(isTripCode("BOM")).toBe(true);
    expect(isTripCode("bom")).toBe(false);
    expect(isTripCode("BO")).toBe(false);
    expect(isTripCode("BOMB")).toBe(false);
    expect(isTripCode("B0M")).toBe(false);
    expect(isTripCode("ÉTÉ")).toBe(false);
  });
});

describe("suggestTripCode", () => {
  it("suggests the main airport for a city, in English or Thai", () => {
    expect(suggestTripCode("Mumbai")).toBe("BOM");
    expect(suggestTripCode("มุมไบ")).toBe("BOM");
    expect(suggestTripCode("โตเกียว")).toBe("HND");
    expect(suggestTripCode("Chiang Mai")).toBe("CNX");
    expect(suggestTripCode("เชียงใหม่")).toBe("CNX");
  });

  it("finds the place inside a longer destination", () => {
    expect(suggestTripCode("Tokyo, Japan")).toBe("HND");
    expect(suggestTripCode("ทริปโอซาก้า เกียวโต")).toBe("KIX");
    expect(suggestTripCode("  SEOUL  ")).toBe("ICN");
  });

  it("prefers the longest matching name", () => {
    expect(suggestTripCode("Chiang Rai")).toBe("CEI");
    expect(suggestTripCode("เชียงราย")).toBe("CEI");
  });

  it("matches English names on word boundaries only", () => {
    // "goa" must not match inside "Chicago"
    expect(suggestTripCode("Chicago")).toBe("ORD");
  });

  it("falls back to the first three Latin letters of an unknown place", () => {
    expect(suggestTripCode("Zermatt")).toBe("ZER");
    expect(suggestTripCode("St. Ives")).toBe("STI");
  });

  it("returns null when there is nothing to suggest", () => {
    expect(suggestTripCode("")).toBeNull();
    expect(suggestTripCode("บ้านยาย")).toBeNull();
    expect(suggestTripCode("Xi")).toBeNull();
  });
});

describe("followDestination", () => {
  it("follows the destination while the creator has not typed a code", () => {
    expect(followDestination({ code: "", typed: false }, "Mumbai")).toEqual({ code: "BOM", typed: false });
    expect(followDestination({ code: "BOM", typed: false }, "Seoul")).toEqual({ code: "ICN", typed: false });
  });

  it("keeps a typed code when the destination changes", () => {
    expect(followDestination({ code: "PUA", typed: true }, "Seoul")).toEqual({ code: "PUA", typed: true });
  });

  it("keeps the last code when nothing can be suggested", () => {
    expect(followDestination({ code: "BOM", typed: false }, "บ้านยาย")).toEqual({ code: "BOM", typed: false });
  });
});
