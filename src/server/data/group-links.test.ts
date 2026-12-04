import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import {
  createGroupLinkCode,
  findLinkedTrip,
  findTripByLinkCode,
  getGroupLinkFor,
  linkGroup,
  unlinkGroup,
} from "./group-links";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { createTrip } from "./trips";

// Obviously fake LINE IDs.
const CREATOR_ID = "U0123456789abcdef0123456789abcdef";
const OTHER_ID = "Ufedcba9876543210fedcba9876543210";
const GROUP_A = "C00000000000000000000000000000000";
const GROUP_B = "C11111111111111111111111111111111";
const NOW = new Date("2027-01-10T03:00:00.000Z");

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const creator = () => as({ userId: CREATOR_ID, name: "ต้น" });
const other = () => as({ userId: OTHER_ID, name: "แพร" });

async function newTrip(name = "โตเกียว 5 วัน") {
  const { tripId } = await createTrip.execute(creator(), {
    details: { name, destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  return tripId;
}

const minutes = (n: number) => n * 60_000;

beforeEach(() => {
  fake = fakeTablesDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createGroupLinkCode", () => {
  it("gives the Trip creator a 6-digit code that lasts 10 minutes and finds the Trip", async () => {
    const tripId = await newTrip();
    const { code, expiresAt } = await createGroupLinkCode.execute(creator(), { tripId });

    expect(code).toMatch(/^\d{6}$/);
    expect(new Date(expiresAt).getTime()).toBe(NOW.getTime() + minutes(10));
    expect(await getGroupLinkFor(creator(), tripId)).toEqual({ isLinked: false, code: { code, expiresAt } });
    expect((await findTripByLinkCode(fake.db, code))?.trip.id).toBe(tripId);
  });

  it("replaces the previous code: only the newest works", async () => {
    const tripId = await newTrip();
    const first = await createGroupLinkCode.execute(creator(), { tripId });
    const second = await createGroupLinkCode.execute(creator(), { tripId });

    expect(fake.tables("group_links")).toHaveLength(1);
    if (first.code !== second.code) expect(await findTripByLinkCode(fake.db, first.code)).toBeNull();
    expect((await findTripByLinkCode(fake.db, second.code))?.trip.id).toBe(tripId);
  });

  it("is the Trip creator's only, never on a Closed Trip", async () => {
    const tripId = await newTrip();
    await expect(createGroupLinkCode.execute(other(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createGroupLinkCode.execute(as(null), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createGroupLinkCode.execute(creator(), { tripId: "../x" })).rejects.toBeInstanceOf(InvalidInputError);
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(createGroupLinkCode.execute(creator(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("group_links")).toHaveLength(0);
  });

  it("shows nothing to anyone but the Trip creator", async () => {
    const tripId = await newTrip();
    await createGroupLinkCode.execute(creator(), { tripId });
    expect(await getGroupLinkFor(other(), tripId)).toBeNull();
    expect(await getGroupLinkFor(as(null), tripId)).toBeNull();
  });
});

describe("findTripByLinkCode", () => {
  it("finds nothing once the code has expired, for a malformed code, or on a Closed Trip", async () => {
    const tripId = await newTrip();
    const { code } = await createGroupLinkCode.execute(creator(), { tripId });

    expect(await findTripByLinkCode(fake.db, "12345")).toBeNull();
    vi.setSystemTime(NOW.getTime() + minutes(10));
    expect(await findTripByLinkCode(fake.db, code)).toBeNull();
    expect(await getGroupLinkFor(creator(), tripId)).toEqual({ isLinked: false, code: null });

    vi.setSystemTime(NOW);
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    expect(await findTripByLinkCode(fake.db, code)).toBeNull();
  });
});

describe("linkGroup", () => {
  it("links the group to the Trip and uses the code up", async () => {
    const tripId = await newTrip();
    const { code } = await createGroupLinkCode.execute(creator(), { tripId });

    const result = await linkGroup.execute(creator(), { code, groupId: GROUP_A });
    expect(result).toMatchObject({ status: "linked", trip: { id: tripId } });
    expect((await findLinkedTrip(fake.db, GROUP_A))?.id).toBe(tripId);
    expect(await getGroupLinkFor(creator(), tripId)).toEqual({ isLinked: true, code: null });
    expect(await findTripByLinkCode(fake.db, code)).toBeNull();
  });

  it("refuses a used code, so a replayed event changes nothing", async () => {
    const tripId = await newTrip();
    const { code } = await createGroupLinkCode.execute(creator(), { tripId });
    await linkGroup.execute(creator(), { code, groupId: GROUP_A });
    const after = structuredClone(fake.tables("group_links"));

    await expect(linkGroup.execute(creator(), { code, groupId: GROUP_A })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(linkGroup.execute(creator(), { code, groupId: GROUP_B })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("group_links")).toEqual(after);
  });

  it("refuses anyone but the Trip creator, an expired code and bad input", async () => {
    const tripId = await newTrip();
    const { code } = await createGroupLinkCode.execute(creator(), { tripId });

    await expect(linkGroup.execute(other(), { code, groupId: GROUP_A })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(linkGroup.execute(as(null), { code, groupId: GROUP_A })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(linkGroup.execute(creator(), { code, groupId: "not-a-group" })).rejects.toBeInstanceOf(InvalidInputError);
    vi.setSystemTime(NOW.getTime() + minutes(11));
    await expect(linkGroup.execute(creator(), { code, groupId: GROUP_A })).rejects.toBeInstanceOf(ForbiddenError);
    expect(await findLinkedTrip(fake.db, GROUP_A)).toBeNull();
  });

  it("one group chat links to one Trip: a group linked elsewhere is refused and the code stays", async () => {
    const tokyo = await newTrip("โตเกียว 5 วัน");
    const khaoYai = await newTrip("เขาใหญ่ 2 วัน");
    await linkGroup.execute(creator(), { code: (await createGroupLinkCode.execute(creator(), { tripId: khaoYai })).code, groupId: GROUP_A });
    const { code } = await createGroupLinkCode.execute(creator(), { tripId: tokyo });

    const result = await linkGroup.execute(creator(), { code, groupId: GROUP_A });
    expect(result).toEqual({ status: "taken", tripName: "เขาใหญ่ 2 วัน" });
    expect((await findLinkedTrip(fake.db, GROUP_A))?.id).toBe(khaoYai);
    expect((await findTripByLinkCode(fake.db, code))?.trip.id).toBe(tokyo);
  });

  it("one Trip links to one group chat: a new code typed in another group moves the link there", async () => {
    const tripId = await newTrip();
    await linkGroup.execute(creator(), { code: (await createGroupLinkCode.execute(creator(), { tripId })).code, groupId: GROUP_A });
    await linkGroup.execute(creator(), { code: (await createGroupLinkCode.execute(creator(), { tripId })).code, groupId: GROUP_B });

    expect(await findLinkedTrip(fake.db, GROUP_A)).toBeNull();
    expect((await findLinkedTrip(fake.db, GROUP_B))?.id).toBe(tripId);
  });
});

describe("unlinkGroup", () => {
  it("lets the Trip creator unlink, and nobody else", async () => {
    const tripId = await newTrip();
    await linkGroup.execute(creator(), { code: (await createGroupLinkCode.execute(creator(), { tripId })).code, groupId: GROUP_A });

    await expect(unlinkGroup.execute(other(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    expect((await findLinkedTrip(fake.db, GROUP_A))?.id).toBe(tripId);

    await unlinkGroup.execute(creator(), { tripId });
    expect(await findLinkedTrip(fake.db, GROUP_A)).toBeNull();
    expect(await getGroupLinkFor(creator(), tripId)).toEqual({ isLinked: false, code: null });
  });
});
