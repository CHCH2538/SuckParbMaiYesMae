import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { ForbiddenError, InvalidInputError, type MutationContext } from "../data/mutation";

let fake = fakeTablesDb();
vi.mock("../data/db", () => ({ tablesDb: () => fake.db }));

const { createTrip, updateTripLook } = await import("./mutations");

const creator: MutationContext = { actor: { userId: "U0123456789abcdef0123456789abcdef", name: "ต้น" } };
const otherMember: MutationContext = { actor: { userId: "Ufedcba9876543210fedcba9876543210", name: "แพร" } };
const signedOut: MutationContext = { actor: null };

const newTrip = {
  details: { name: "เชียงใหม่", destination: "Chiang Mai", startDate: "2027-01-10", endDate: "2027-01-12" },
  look: { code: "CNX", theme: { kind: "preset", id: "forest" }, sticker: "camping" },
  promptPayId: "0812345678",
};
const look = { code: "PUA", theme: { kind: "mix", hue: 30, tone: "sod" }, sticker: "moai" };

beforeEach(() => {
  fake = fakeTablesDb();
});

describe("createTrip", () => {
  it("needs a signed-in person", async () => {
    await expect(createTrip.execute(signedOut, newTrip)).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("trips")).toEqual([]);
  });

  it("refuses invalid input without saving anything", async () => {
    await expect(createTrip.execute(creator, { ...newTrip, promptPayId: "nope" })).rejects.toBeInstanceOf(InvalidInputError);
    expect(fake.tables("trips")).toEqual([]);
  });

  it("creates the Trip for the signed-in person", async () => {
    const { tripId } = await createTrip.execute(creator, newTrip);
    expect(fake.tables("trips")[0]).toMatchObject({ $id: tripId, creatorUserId: creator.actor!.userId });
  });
});

describe("updateTripLook", () => {
  it("lets only the Trip creator change the look", async () => {
    const { tripId } = await createTrip.execute(creator, newTrip);

    await expect(updateTripLook.execute(otherMember, { tripId, look })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateTripLook.execute(signedOut, { tripId, look })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("trips")[0]).toMatchObject({ code: "CNX" });

    await updateTripLook.execute(creator, { tripId, look });
    expect(fake.tables("trips")[0]).toMatchObject({ code: "PUA", themeId: null, mixHue: 30, mixTone: "sod" });
  });

  it("refuses a Closed Trip and a Trip that does not exist", async () => {
    const { tripId } = await createTrip.execute(creator, newTrip);
    fake.tables("trips")[0]!.closedAt = "2027-02-01T00:00:00.000Z";
    await expect(updateTripLook.execute(creator, { tripId, look })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateTripLook.execute(creator, { tripId: "nope", look })).rejects.toBeInstanceOf(ForbiddenError);
  });
});
