import { beforeEach, describe, expect, it } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { createTrip, createTripInput, getTripFor, listTripsFor, updateTripLook } from "./trips";

const LINE_ID = "U0123456789abcdef0123456789abcdef";
const OTHER_LINE_ID = "Ufedcba9876543210fedcba9876543210";

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const creator = () => as({ userId: LINE_ID, name: "ต้น" });
const other = () => as({ userId: OTHER_LINE_ID, name: "แพร" });
const signedOut = () => as(null);

function newTrip(overrides: Partial<{ name: string; startDate: string; endDate: string; promptPayId: string }> = {}) {
  return {
    details: {
      name: overrides.name ?? "  ญี่ปุ่นหน้าหนาว  ",
      destination: "Tokyo",
      startDate: overrides.startDate ?? "2027-04-03",
      endDate: overrides.endDate ?? "2027-04-07",
    },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: overrides.promptPayId ?? "081-234-5678",
  };
}
const look = { code: "PUA", theme: { kind: "mix", hue: 200, tone: "pastel" }, sticker: "moai" };

beforeEach(() => {
  fake = fakeTablesDb();
});

describe("createTripInput", () => {
  it("trims names and normalizes the PromptPay ID", () => {
    const parsed = createTripInput.parse(newTrip());
    expect(parsed.details.name).toBe("ญี่ปุ่นหน้าหนาว");
    expect(parsed.promptPayId).toBe("0812345678");
  });

  it("refuses an end date before the start, a bad code, a bad mixed colour or a bad PromptPay ID", () => {
    const base = newTrip();
    expect(createTripInput.safeParse({ ...base, details: { ...base.details, endDate: "2027-04-02" } }).success).toBe(false);
    expect(createTripInput.safeParse({ ...base, look: { ...base.look, code: "hnd" } }).success).toBe(false);
    expect(createTripInput.safeParse({ ...base, look: { ...base.look, theme: { kind: "mix", hue: 360, tone: "sod" } } }).success).toBe(false);
    expect(createTripInput.safeParse({ ...base, promptPayId: "12345" }).success).toBe(false);
  });

  it("accepts only themes, tones and stickers the pickers offer", () => {
    const base = newTrip();
    const withLook = (lookPatch: object) => ({ ...base, look: { ...base.look, ...lookPatch } });
    expect(createTripInput.safeParse(withLook({ theme: { kind: "preset", id: "cream" } })).success).toBe(true);
    expect(createTripInput.safeParse(withLook({ theme: { kind: "preset", id: "rainbow" } })).success).toBe(false);
    expect(createTripInput.safeParse(withLook({ theme: { kind: "mix", hue: 10, tone: "vivid" } })).success).toBe(false);
    expect(createTripInput.safeParse(withLook({ sticker: "money_with_wings" })).success).toBe(true);
    expect(createTripInput.safeParse(withLook({ sticker: "not_a_sticker" })).success).toBe(false);
  });
});

describe("createTrip", () => {
  it("creates the Trip, the creator as first Member, and one Pool wallet held by them", async () => {
    const { tripId } = await createTrip.execute(creator(), newTrip());

    expect(fake.tables("trips")[0]).toMatchObject({ $id: tripId, name: "ญี่ปุ่นหน้าหนาว", code: "HND", themeId: "tomato", mixHue: null, creatorUserId: LINE_ID });
    const member = fake.tables("members")[0]!;
    expect(member).toMatchObject({ tripId, userId: LINE_ID, name: "ต้น" });
    expect(fake.tables("pool_wallets")).toEqual([
      expect.objectContaining({ tripId, moneyHolderMemberId: member.$id, promptPayId: "0812345678" }),
    ]);
    expect(fake.tables("invites")).toEqual([expect.objectContaining({ tripId, token: expect.stringMatching(/^[A-Za-z0-9_-]{32}$/) })]);
  });

  it.each(["pool_wallets", "invites"])("leaves nothing behind when the %s row fails", async (failing) => {
    fake = fakeTablesDb({ failOnCreate: (table) => table === failing });
    await expect(createTrip.execute(creator(), newTrip())).rejects.toThrow("boom");
    for (const table of ["trips", "members", "pool_wallets", "invites"]) expect(fake.tables(table)).toEqual([]);
    expect(fake.openTransactions()).toBe(0);
  });

  it("refuses a 21st Trip that is not Closed, as an invalid-input issue on the trip", async () => {
    for (let i = 0; i < 20; i++) await createTrip.execute(creator(), newTrip({ name: `ทริป ${i}` }));
    const refused = createTrip.execute(creator(), newTrip({ name: "ทริปที่ 21" }));
    await expect(refused).rejects.toBeInstanceOf(InvalidInputError);
    await expect(refused).rejects.toMatchObject({ issues: [{ path: "trip", code: "too_many_trips" }] });
    expect(fake.tables("trips")).toHaveLength(20);

    await createTrip.execute(other(), newTrip({ name: "คนอื่นยังสร้างได้" }));
    fake.tables("trips")[0]!.closedAt = "2027-02-01T00:00:00.000Z";
    await createTrip.execute(creator(), newTrip({ name: "ปิดไปหนึ่ง สร้างได้อีกหนึ่ง" }));
    expect(fake.tables("trips")).toHaveLength(22);
  });

  it("saves the planned collections as Collections 1, 2… with the default name, in the same transaction", async () => {
    const { tripId } = await createTrip.execute(creator(), {
      ...newTrip(),
      collections: [
        { amount: "10,000", dueDate: "2027-01-15" },
        { amount: "5,000.50", dueDate: "2027-03-01" },
      ],
    });
    expect(fake.tables("collections")).toEqual([
      expect.objectContaining({ tripId, number: 1, name: null, dueDate: "2027-01-15", amountSatang: 1000000 }),
      expect.objectContaining({ tripId, number: 2, name: null, dueDate: "2027-03-01", amountSatang: 500050 }),
    ]);
    expect(fake.tables("change_history").map((c) => [c.action, c.memberId])).toEqual([
      ["collection_created", fake.tables("members")[0]!.$id],
      ["collection_created", fake.tables("members")[0]!.$id],
    ]);
  });

  it("allows no collections at all", async () => {
    await createTrip.execute(creator(), newTrip());
    await createTrip.execute(creator(), { ...newTrip({ name: "อีกทริป" }), collections: [] });
    expect(fake.tables("collections")).toEqual([]);
  });

  it("leaves nothing behind when a collection fails to save", async () => {
    fake = fakeTablesDb({ failOnCreate: (table) => table === "collections" });
    await expect(createTrip.execute(creator(), { ...newTrip(), collections: [{ amount: "1", dueDate: "2027-01-15" }] })).rejects.toThrow("boom");
    for (const table of ["trips", "members", "pool_wallets", "invites", "collections"]) expect(fake.tables(table)).toEqual([]);
  });

  it("names what to fix in each collection", async () => {
    const refused = await createTrip
      .execute(creator(), {
        ...newTrip(),
        collections: [
          { amount: "", dueDate: "2027-01-15" },
          { amount: "0", dueDate: "2020-01-01" },
          { amount: "abc", dueDate: "" },
        ],
      })
      .catch((e: unknown) => e);
    expect((refused as InvalidInputError).issues).toEqual([
      { path: "collections.0.amount", code: "required" },
      { path: "collections.1.amount", code: "too_small" },
      { path: "collections.1.dueDate", code: "past" },
      { path: "collections.2.amount", code: "invalid" },
      { path: "collections.2.dueDate", code: "required" },
    ]);
    const tooMany = Array.from({ length: 13 }, () => ({ amount: "1", dueDate: "2027-01-15" }));
    await expect(createTrip.execute(creator(), { ...newTrip(), collections: tooMany })).rejects.toBeInstanceOf(InvalidInputError);
    expect(fake.tables("trips")).toEqual([]);
  });

  it("needs a signed-in person and valid input", async () => {
    await expect(createTrip.execute(signedOut(), newTrip())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createTrip.execute(creator(), newTrip({ promptPayId: "nope" }))).rejects.toBeInstanceOf(InvalidInputError);
    expect(fake.tables("trips")).toEqual([]);
  });
});

describe("listTripsFor", () => {
  it("lists only the actor's Trips, grouped by date, with Member counts", async () => {
    await createTrip.execute(creator(), newTrip({ name: "ทริปหน้า", startDate: "2027-06-01", endDate: "2027-06-03" }));
    await createTrip.execute(creator(), newTrip({ name: "ทริปนี้", startDate: "2027-04-01", endDate: "2027-04-10" }));
    await createTrip.execute(other(), newTrip({ name: "ของคนอื่น" }));

    const trips = await listTripsFor(creator(), "2027-04-05");
    expect(trips.map((t) => [t.name, t.group, t.phase, t.memberCount])).toEqual([
      ["ทริปนี้", "current", "trip", 1],
      ["ทริปหน้า", "upcoming", "pre-trip", 1],
    ]);
  });

  it("never includes LINE user IDs, and is empty when signed out", async () => {
    await createTrip.execute(creator(), newTrip());
    const trips = await listTripsFor(creator(), "2027-04-05");
    expect(JSON.stringify(trips)).not.toContain(LINE_ID);
    expect(trips[0]!.isCreator).toBe(true);
    expect(await listTripsFor(signedOut())).toEqual([]);
  });
});

describe("getTripFor", () => {
  it("returns the Trip to a Member and null to anyone else", async () => {
    const { tripId } = await createTrip.execute(creator(), newTrip());

    const trip = await getTripFor(creator(), tripId, "2027-04-01");
    expect(trip).toMatchObject({ id: tripId, phase: "pre-trip", isCreator: true });
    expect(JSON.stringify(trip)).not.toContain(LINE_ID);

    expect(await getTripFor(other(), tripId)).toBeNull();
    expect(await getTripFor(signedOut(), tripId)).toBeNull();
    expect(await getTripFor(creator(), "missing")).toBeNull();
    expect(await getTripFor(creator(), "../etc")).toBeNull();
  });

  it("gives a Closed Trip the Bangkok day it closed, and an open one none", async () => {
    const { tripId } = await createTrip.execute(creator(), newTrip());
    expect(await getTripFor(creator(), tripId, "2027-04-01")).not.toHaveProperty("closedOn");

    fake.tables("trips")[0]!.closedAt = "2027-04-20T18:30:00.000Z";
    expect(await getTripFor(creator(), tripId, "2027-04-01")).toMatchObject({ closed: true, closedOn: "2027-04-21" });
  });
});

describe("updateTripLook", () => {
  it("lets only the Trip creator change the look, switching between a theme and a mixed colour", async () => {
    const { tripId } = await createTrip.execute(creator(), newTrip());

    await expect(updateTripLook.execute(other(), { tripId, look })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateTripLook.execute(signedOut(), { tripId, look })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("trips")[0]).toMatchObject({ code: "HND" });

    await updateTripLook.execute(creator(), { tripId, look });
    expect((await getTripFor(creator(), tripId))?.look).toEqual(look);

    await updateTripLook.execute(creator(), { tripId, look: { ...look, theme: { kind: "preset", id: "mint" } } });
    expect((await getTripFor(creator(), tripId))?.look.theme).toEqual({ kind: "preset", id: "mint" });
  });

  it("refuses a Closed Trip and a Trip that does not exist", async () => {
    const { tripId } = await createTrip.execute(creator(), newTrip());
    fake.tables("trips")[0]!.closedAt = "2027-02-01T00:00:00.000Z";
    await expect(updateTripLook.execute(creator(), { tripId, look })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateTripLook.execute(creator(), { tripId: "nope", look })).rejects.toBeInstanceOf(ForbiddenError);
  });
});
