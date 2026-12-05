import { describe, expect, it } from "vitest";
import {
  OWING_MEMBERS_MIN_FOR_GROUP_AMOUNT,
  PAYERS_MIN_FOR_GROUP_AMOUNT,
  groupMayShowAmounts,
  groupMayShowPerPersonAmount,
} from "./group-disclosure";

describe("groupMayShowPerPersonAmount (H1)", () => {
  it("never with fewer than 2 Members who owe: the amount would be that one Member's", () => {
    expect(OWING_MEMBERS_MIN_FOR_GROUP_AMOUNT).toBe(2);
    expect(groupMayShowPerPersonAmount(0)).toBe(false);
    expect(groupMayShowPerPersonAmount(1)).toBe(false);
  });

  it("from 2 Members who owe", () => {
    expect(groupMayShowPerPersonAmount(2)).toBe(true);
    expect(groupMayShowPerPersonAmount(6)).toBe(true);
  });
});

describe("groupMayShowAmounts (M6)", () => {
  it("never with fewer than 3 payers: with 2, each can work out the other's amount", () => {
    expect(PAYERS_MIN_FOR_GROUP_AMOUNT).toBe(3);
    expect(groupMayShowAmounts(0)).toBe(false);
    expect(groupMayShowAmounts(1)).toBe(false);
    expect(groupMayShowAmounts(2)).toBe(false);
  });

  it("from 3 payers", () => {
    expect(groupMayShowAmounts(3)).toBe(true);
    expect(groupMayShowAmounts(10)).toBe(true);
  });
});
