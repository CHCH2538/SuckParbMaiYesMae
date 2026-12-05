// Shared set-up for the Slip tests: ต้น's Trip with แพร as Money holder, a fake database and a fake
// private bucket. `fake` and `bucket` are live bindings: call resetSlipTrip() in beforeEach.
import { expect, vi } from "vitest";
import { inAppSlipCheck } from "@/server/slip-check";
import { createCollection, getCollectionFor } from "@/server/data/collections";
import { addNameOnlyMember, joinTrip } from "@/server/data/members";
import { InvalidInputError, type MutationContext } from "@/server/data/mutation";
import { acceptMoneyHolder, proposeMoneyHolder } from "@/server/data/pool-wallets";
import { sendSlip } from "@/server/data/slips";
import { createTrip } from "@/server/data/trips";
import { fakeSlipImages } from "./fake-slip-images";
import { fakeSlipJpeg, slipQrText } from "./fake-slip";
import { fakeTablesDb } from "./fake-tables-db";
import { signedInJustNow } from "@/test/fresh-sign-in";

export const TON = "U0123456789abcdef0123456789abcdef"; // Trip creator
export const PRAE = "Ufedcba9876543210fedcba9876543210"; // Money holder
export const GUY = "U11111111111111111111111111111111"; // a Member
export const MINT = "U33333333333333333333333333333333"; // another Member
export const STRANGER = "U22222222222222222222222222222222";

export let fake = fakeTablesDb();
export let bucket = fakeSlipImages();

export function resetSlipTrip() {
  fake = fakeTablesDb();
  bucket = fakeSlipImages();
  vi.useFakeTimers({ toFake: ["Date"] });
}

export const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
export const ton = () => as({ userId: TON, name: "ต้น" });
export const prae = () => as({ userId: PRAE, name: "แพร" });
export const guy = () => as({ userId: GUY, name: "กาย" });
export const mint = () => as({ userId: MINT, name: "มิ้นท์" });
export const stranger = () => as({ userId: STRANGER, name: "คนอื่น" });
export const slipDeps = () => ({ images: bucket.images, check: inAppSlipCheck });
export const send = (ctx: MutationContext, input: object) => sendSlip(slipDeps()).execute(ctx, input);

export const memberIdOf = (name: string) => fake.tables("members").find((m) => m.name === name)!.$id;
export const slipRow = () => fake.tables("slips").at(-1)!;
export const at = (iso: string) => vi.setSystemTime(new Date(iso));

/** ต้น's Trip: แพร is Money holder, กาย and มิ้นท์ Members, น้อง name-only. One ฿10,000 Collection. */
export async function setup() {
  at("2026-12-01T03:00:00.000Z");
  const { tripId } = await createTrip.execute(ton(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  const token = fake.tables("invites")[0]!.token as string;
  await joinTrip.execute(prae(), { token });
  await joinTrip.execute(guy(), { token });
  await joinTrip.execute(mint(), { token });
  await addNameOnlyMember.execute(ton(), { tripId, name: "น้อง" });
  await proposeMoneyHolder.execute(ton(), { tripId, memberId: memberIdOf("แพร") });
  await acceptMoneyHolder.execute(signedInJustNow(prae()), { tripId, promptPayId: "0898765432" });
  at("2026-12-02T03:00:00.000Z");
  const { collectionId } = await createCollection.execute(ton(), { tripId, amount: "10,000", dueDate: "2027-01-15" });
  at("2026-12-03T03:00:00.000Z");
  return { tripId, collectionId };
}

/** A Slip photo; `ref` is the transfer's reference in its QR, null for no QR. Bank 014. */
export const slipImage = async (ref: string | null) => new Uint8Array(await fakeSlipJpeg(ref === null ? null : slipQrText("014", ref)));

export const standing = async (tripId: string, collectionId: string, name: string) =>
  (await getCollectionFor(ton(), tripId, collectionId))!.members.find((m) => m.displayName === name)!;

export const issuesOf = async (promise: Promise<unknown>) => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(InvalidInputError);
  return (error as InvalidInputError).issues;
};
