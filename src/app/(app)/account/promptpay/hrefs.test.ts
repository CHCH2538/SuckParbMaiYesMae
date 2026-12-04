import { describe, expect, it } from "vitest";
import { backHrefOf, doneHrefOf, fromTripOf, toastOf } from "./hrefs";

describe("my PromptPay links (SUC-38)", () => {
  it("goes back to the Trip's Members screen only for a well-formed Trip ID", () => {
    expect(backHrefOf(fromTripOf("t1"))).toBe("/trips/t1/members");
    for (const bad of [undefined, "", "//evil.example", "../x", "a/b", ["t1"]]) expect(backHrefOf(fromTripOf(bad))).toBe("/");
  });

  it("lands with the toast on the screen it came from", () => {
    expect(doneHrefOf("t1", "saved")).toBe("/trips/t1/members?promptPay=saved");
    expect(doneHrefOf(undefined, "removed")).toBe("/account/promptpay?promptPay=removed");
  });

  it("reads only the three toasts", () => {
    expect(toastOf("changed")).toBe("changed");
    expect(toastOf("other")).toBeNull();
    expect(toastOf(undefined)).toBeNull();
  });
});
