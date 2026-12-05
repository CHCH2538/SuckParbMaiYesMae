import { describe, expect, it } from "vitest";
import { newCollectionInput, recordPaymentInput, toNewCollectionResult } from "./form-data";

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
};

describe("newCollectionInput", () => {
  it("collects each changed Member's amount under amounts, as typed", () => {
    expect(newCollectionInput("t1", form({ name: "", amount: "10,000", dueDate: "2027-01-15", "amount.m1": "0", "amount.m2": "5,000" }))).toEqual({
      tripId: "t1",
      name: "",
      amount: "10,000",
      dueDate: "2027-01-15",
      amounts: { m1: "0", m2: "5,000" },
    });
  });
});

describe("toNewCollectionResult", () => {
  it("names a Member's amount issue the way the form does", () => {
    expect(
      toNewCollectionResult({ ok: false, error: "invalid", issues: [{ path: "amounts.m1", code: "invalid" }, { path: "amount", code: "required" }] }),
    ).toEqual({ ok: false, error: "invalid", issues: [{ path: "amount.m1", code: "invalid" }, { path: "amount", code: "required" }] });
    expect(toNewCollectionResult({ ok: false, error: "forbidden" })).toEqual({ ok: false, error: "forbidden" });
  });
});

describe("recordPaymentInput", () => {
  it("passes text only, with an empty method when none was picked", () => {
    expect(recordPaymentInput("t1", "c1", form({ memberId: "m1", amount: "5,000", receivedDate: "2027-01-16" }))).toEqual({
      tripId: "t1",
      collectionId: "c1",
      memberId: "m1",
      amount: "5,000",
      receivedDate: "2027-01-16",
      method: "",
      note: "",
    });
  });

  it("passes the form's one-time key when it has one (SUC-56 M5)", () => {
    const key = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";
    expect(recordPaymentInput("t1", "c1", form({ memberId: "m1", requestKey: key }))).toMatchObject({ requestKey: key });
  });
});
