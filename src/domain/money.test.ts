import { describe, expect, it } from "vitest";
import { assertSatang, bahtParts, formatBaht, isSatang } from "./money";

describe("formatBaht", () => {
  it("formats integer satang", () => {
    expect(formatBaht(1000050)).toBe("฿10,000.50");
    expect(formatBaht(1000000)).toBe("฿10,000"); // whole baht: no decimals
    expect(formatBaht(-77000)).toBe("−฿770");
    expect(formatBaht(120000, { plus: true })).toBe("+฿1,200");
    expect(formatBaht(5)).toBe("฿0.05");
    expect(formatBaht(0)).toBe("฿0");
    expect(formatBaht(0, { plus: true })).toBe("฿0");
    expect(formatBaht(-5)).toBe("−฿0.05");
  });

  it("rejects anything that is not whole satang", () => {
    expect(() => formatBaht(10.5)).toThrow(TypeError);
    expect(() => formatBaht(Number.NaN)).toThrow(TypeError);
    expect(() => formatBaht(Number.POSITIVE_INFINITY)).toThrow(TypeError);
    expect(() => formatBaht(2 ** 53)).toThrow(TypeError);
  });
});

describe("satang checks", () => {
  it("accepts safe integers only", () => {
    expect(isSatang(100)).toBe(true);
    expect(isSatang(-1)).toBe(true);
    expect(isSatang(0.1)).toBe(false);
    expect(() => assertSatang(1.5)).toThrow(TypeError);
  });

  it("splits sign and digits for the display layout", () => {
    expect(bahtParts(-123456)).toEqual({ sign: "−", digits: "1,234.56" });
  });
});
