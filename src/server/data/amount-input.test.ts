import { beforeEach, describe, expect, it } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { InvalidInputError, type MutationContext } from "./mutation";
import { createTrip } from "./trips";

// SUC-63 item 8: the amount box now drops letters, but the server never trusts the box. Every amount
// mutation reads typed baht through the one shared schema (bahtAmount / memberBahtAmount in fields.ts).

let fake = fakeTablesDb();
const ton = (): MutationContext => ({ actor: { userId: "U0123456789abcdef0123456789abcdef", name: "ต้น" }, db: fake.db });

beforeEach(() => {
  fake = fakeTablesDb();
});

describe("a typed amount with letters", () => {
  it("is refused by createTrip's planned Collection, and nothing is written", async () => {
    for (const amount of ["aaa", "12a", "1e3", "๑๒ก"]) {
      const error = await createTrip
        .execute(ton(), {
          details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2099-04-03", endDate: "2099-04-07" },
          look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
          promptPayId: "0812345678",
          collections: [{ amount, dueDate: "2099-01-15" }],
        })
        .catch((e: unknown) => e);
      expect(error, amount).toBeInstanceOf(InvalidInputError);
      expect((error as InvalidInputError).issues, amount).toEqual([{ path: "collections.0.amount", code: "invalid" }]);
    }
    expect(fake.tables("trips")).toEqual([]);
  });
});
