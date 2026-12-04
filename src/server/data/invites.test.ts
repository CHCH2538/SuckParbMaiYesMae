import { beforeEach, describe, expect, it } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { createInviteLink, findInviteTripId, getInviteFor, turnOffInviteLink } from "./invites";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { createTrip } from "./trips";

const LINE_ID = "U0123456789abcdef0123456789abcdef";
const OTHER_LINE_ID = "Ufedcba9876543210fedcba9876543210";

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const creator = () => as({ userId: LINE_ID, name: "ต้น" });
const other = () => as({ userId: OTHER_LINE_ID, name: "แพร" });

async function newTrip() {
  const { tripId } = await createTrip.execute(creator(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  return tripId;
}

beforeEach(() => {
  fake = fakeTablesDb();
});

describe("createInviteLink", () => {
  it("a new Trip starts with a random base64url link of 192 bits that finds the Trip", async () => {
    const tripId = await newTrip();
    const invite = await getInviteFor(creator(), tripId);
    if (invite?.state !== "on") throw new Error("expected an active link");
    expect(invite.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(await findInviteTripId(fake.db, invite.token)).toBe(tripId);
  });

  it("makes a link for a Trip that has none (created before Trips came with one)", async () => {
    const tripId = await newTrip();
    fake.tables("invites").length = 0;
    expect(await getInviteFor(creator(), tripId)).toEqual({ state: "none" });

    await createInviteLink.execute(creator(), { tripId });
    const invite = await getInviteFor(creator(), tripId);
    if (invite?.state !== "on") throw new Error("expected an active link");
    expect(await findInviteTripId(fake.db, invite.token)).toBe(tripId);
  });

  it("replaces the old token: one active link per Trip, and the old one stops working", async () => {
    const tripId = await newTrip();
    await createInviteLink.execute(creator(), { tripId });
    const first = await getInviteFor(creator(), tripId);
    await createInviteLink.execute(creator(), { tripId });
    const second = await getInviteFor(creator(), tripId);
    if (first?.state !== "on" || second?.state !== "on") throw new Error("expected active links");

    expect(second.token).not.toBe(first.token);
    expect(fake.tables("invites")).toHaveLength(1);
    expect(await findInviteTripId(fake.db, first.token)).toBeNull();
    expect(await findInviteTripId(fake.db, second.token)).toBe(tripId);
  });

  it("is the Trip creator's only, never on a Closed Trip", async () => {
    const tripId = await newTrip();
    await expect(createInviteLink.execute(other(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createInviteLink.execute(as(null), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createInviteLink.execute(creator(), { tripId: "../x" })).rejects.toBeInstanceOf(InvalidInputError);
    const before = structuredClone(fake.tables("invites"));
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(createInviteLink.execute(creator(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("invites")).toEqual(before);
  });
});

describe("turnOffInviteLink", () => {
  it("kills the link at once and shows it as off until a new one is made", async () => {
    const tripId = await newTrip();
    await createInviteLink.execute(creator(), { tripId });
    const before = await getInviteFor(creator(), tripId);
    if (before?.state !== "on") throw new Error("expected an active link");

    await turnOffInviteLink.execute(creator(), { tripId });
    expect(await getInviteFor(creator(), tripId)).toEqual({ state: "off" });
    expect(await findInviteTripId(fake.db, before.token)).toBeNull();

    await createInviteLink.execute(creator(), { tripId });
    expect((await getInviteFor(creator(), tripId))?.state).toBe("on");
  });

  it("is the Trip creator's only", async () => {
    const tripId = await newTrip();
    await createInviteLink.execute(creator(), { tripId });
    await expect(turnOffInviteLink.execute(other(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    expect((await getInviteFor(creator(), tripId))?.state).toBe("on");
  });
});

describe("getInviteFor", () => {
  it("shows the token to the Trip creator only", async () => {
    const tripId = await newTrip();
    await createInviteLink.execute(creator(), { tripId });
    expect(await getInviteFor(other(), tripId)).toBeNull();
    expect(await getInviteFor(as(null), tripId)).toBeNull();
    expect(await getInviteFor(creator(), "../x")).toBeNull();
  });
});

describe("findInviteTripId", () => {
  it("finds nothing for a malformed or unknown token", async () => {
    await newTrip();
    expect(await findInviteTripId(fake.db, "")).toBeNull();
    expect(await findInviteTripId(fake.db, "short")).toBeNull();
    expect(await findInviteTripId(fake.db, "A".repeat(32))).toBeNull();
  });
});
