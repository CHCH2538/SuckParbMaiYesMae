import { describe, expect, it } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { createTripInput, type CreateTripInput } from "./input";
import { getTripForMember, listMyTripsFor } from "./queries";
import { createTripRecords, updateTripLookRecord } from "./repo";

const LINE_ID = "U0123456789abcdef0123456789abcdef";
const OTHER_LINE_ID = "Ufedcba9876543210fedcba9876543210";
const creator = { userId: LINE_ID, name: "ต้น" };

function input(overrides: Partial<{ name: string; startDate: string; endDate: string; promptPayId: string }> = {}): CreateTripInput {
  return createTripInput.parse({
    details: {
      name: overrides.name ?? "  ญี่ปุ่นหน้าหนาว  ",
      destination: "Tokyo",
      startDate: overrides.startDate ?? "2027-04-03",
      endDate: overrides.endDate ?? "2027-04-07",
    },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: overrides.promptPayId ?? "081-234-5678",
  });
}

describe("createTripInput", () => {
  it("trims names and normalizes the PromptPay ID", () => {
    const parsed = input();
    expect(parsed.details.name).toBe("ญี่ปุ่นหน้าหนาว");
    expect(parsed.promptPayId).toBe("0812345678");
  });

  it("refuses an end date before the start date, a bad code or a bad PromptPay ID", () => {
    const base = { details: { name: "x", destination: "y", startDate: "2027-04-03", endDate: "2027-04-07" }, look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "moai" }, promptPayId: "0812345678" };
    expect(createTripInput.safeParse(base).success).toBe(true);
    expect(createTripInput.safeParse({ ...base, details: { ...base.details, endDate: "2027-04-02" } }).success).toBe(false);
    expect(createTripInput.safeParse({ ...base, look: { ...base.look, code: "hnd" } }).success).toBe(false);
    expect(createTripInput.safeParse({ ...base, look: { ...base.look, theme: { kind: "mix", hue: 360, tone: "sod" } } }).success).toBe(false);
    expect(createTripInput.safeParse({ ...base, promptPayId: "12345" }).success).toBe(false);
  });
});

describe("createTripRecords", () => {
  it("creates the Trip, the creator as first Member, and one Pool wallet held by them", async () => {
    const fake = fakeTablesDb();
    const { tripId } = await createTripRecords(fake.db, creator, input());

    const [trip] = fake.tables("trips");
    expect(trip).toMatchObject({ $id: tripId, name: "ญี่ปุ่นหน้าหนาว", code: "HND", themeId: "tomato", mixHue: null, creatorUserId: LINE_ID });
    const member = fake.tables("members")[0]!;
    expect(member).toMatchObject({ tripId, userId: LINE_ID, name: "ต้น" });
    expect(fake.tables("pool_wallets")).toEqual([
      expect.objectContaining({ tripId, moneyHolderMemberId: member.$id, promptPayId: "0812345678" }),
    ]);
  });

  it("leaves nothing behind when a row fails", async () => {
    const fake = fakeTablesDb({ failOnCreate: (table) => table === "pool_wallets" });
    await expect(createTripRecords(fake.db, creator, input())).rejects.toThrow("boom");
    expect(fake.tables("trips")).toEqual([]);
    expect(fake.tables("members")).toEqual([]);
    expect(fake.openTransactions()).toBe(0);
  });
});

describe("listMyTripsFor", () => {
  it("lists only the person's Trips, grouped by date, with Member counts", async () => {
    const fake = fakeTablesDb();
    await createTripRecords(fake.db, creator, input({ name: "ทริปหน้า", startDate: "2027-06-01", endDate: "2027-06-03" }));
    await createTripRecords(fake.db, creator, input({ name: "ทริปนี้", startDate: "2027-04-01", endDate: "2027-04-10" }));
    await createTripRecords(fake.db, { userId: OTHER_LINE_ID, name: "แพร" }, input({ name: "ของคนอื่น" }));

    const trips = await listMyTripsFor(fake.db, LINE_ID, "2027-04-05");
    expect(trips.map((t) => [t.name, t.group, t.phase, t.memberCount])).toEqual([
      ["ทริปนี้", "current", "trip", 1],
      ["ทริปหน้า", "upcoming", "pre-trip", 1],
    ]);
  });

  it("never includes LINE user IDs", async () => {
    const fake = fakeTablesDb();
    await createTripRecords(fake.db, creator, input());
    const trips = await listMyTripsFor(fake.db, LINE_ID, "2027-04-05");
    expect(JSON.stringify(trips)).not.toContain(LINE_ID);
    expect(trips[0]!.isCreator).toBe(true);
  });
});

describe("getTripForMember", () => {
  it("returns the Trip to a Member and null to anyone else", async () => {
    const fake = fakeTablesDb();
    const { tripId } = await createTripRecords(fake.db, creator, input());

    const trip = await getTripForMember(fake.db, tripId, LINE_ID, "2027-04-01");
    expect(trip).toMatchObject({ id: tripId, phase: "pre-trip", isCreator: true });
    expect(JSON.stringify(trip)).not.toContain(LINE_ID);

    expect(await getTripForMember(fake.db, tripId, OTHER_LINE_ID)).toBeNull();
    expect(await getTripForMember(fake.db, "missing", LINE_ID)).toBeNull();
  });
});

describe("updateTripLookRecord", () => {
  it("switches between a theme and a mixed colour", async () => {
    const fake = fakeTablesDb();
    const { tripId } = await createTripRecords(fake.db, creator, input());

    await updateTripLookRecord(fake.db, tripId, { code: "PUA", theme: { kind: "mix", hue: 200, tone: "pastel" }, sticker: "moai" });
    let trip = await getTripForMember(fake.db, tripId, LINE_ID);
    expect(trip?.look).toEqual({ code: "PUA", theme: { kind: "mix", hue: 200, tone: "pastel" }, sticker: "moai" });

    await updateTripLookRecord(fake.db, tripId, { code: "PUA", theme: { kind: "preset", id: "mint" }, sticker: "moai" });
    trip = await getTripForMember(fake.db, tripId, LINE_ID);
    expect(trip?.look.theme).toEqual({ kind: "preset", id: "mint" });
  });
});
