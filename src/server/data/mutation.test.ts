import { describe, expect, it, vi } from "vitest";
import type { TablesDB } from "node-appwrite";
import { z } from "zod";
import { defineMutation, ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";

const db = {} as TablesDB;
const member: MutationContext = { actor: { userId: "user-1", name: "แพร" }, db };
const signedOut: MutationContext = { actor: null, db };

function renameTrip(run = vi.fn(async (_ctx: MutationContext, input: { tripId: string; name: string }) => input.name)) {
  return {
    run,
    mutation: defineMutation({
      name: "renameTrip",
      input: z.object({ tripId: z.string().min(1), name: z.string().min(1) }),
      authorize: (ctx) => ctx.actor !== null,
      run,
    }),
  };
}

describe("defineMutation", () => {
  it("validates input, authorizes, then runs with the parsed input", async () => {
    const { mutation, run } = renameTrip();
    await expect(mutation.execute(member, { tripId: "t1", name: "เชียงใหม่", extra: "dropped" })).resolves.toBe("เชียงใหม่");
    expect(run).toHaveBeenCalledWith(member, { tripId: "t1", name: "เชียงใหม่" });
  });

  it("rejects invalid input before authorizing or running", async () => {
    const authorize = vi.fn(() => true);
    const run = vi.fn(async () => "never");
    const mutation = defineMutation({ name: "m", input: z.object({ amount: z.number().int() }), authorize, run });

    await expect(mutation.execute(member, { amount: 1.5 })).rejects.toBeInstanceOf(InvalidInputError);
    expect(authorize).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("refuses and never runs when authorize says no", async () => {
    const { mutation, run } = renameTrip();
    await expect(mutation.execute(signedOut, { tripId: "t1", name: "x" })).rejects.toBeInstanceOf(ForbiddenError);
    expect(run).not.toHaveBeenCalled();
  });

  it("supports async authorize", async () => {
    const run = vi.fn(async () => "ok");
    const mutation = defineMutation({ name: "m", input: z.object({}), authorize: async () => false, run });
    await expect(mutation.execute(member, {})).rejects.toBeInstanceOf(ForbiddenError);
    expect(run).not.toHaveBeenCalled();
  });

  it("reports a custom issue by the code it names, so forms can say what to fix", async () => {
    const mutation = defineMutation({
      name: "m",
      input: z.object({
        dueDate: z.string().refine(() => false, { params: { code: "past" } }),
        note: z.string().max(1),
        other: z.string().refine(() => false),
      }),
      authorize: () => true,
      run: async () => undefined,
    });
    const error = await mutation.execute(member, { dueDate: "2020-01-01", note: "long", other: "" }).catch((e: unknown) => e);
    expect((error as InvalidInputError).issues).toEqual([
      { path: "dueDate", code: "past" },
      { path: "note", code: "too_big" },
      { path: "other", code: "custom" },
    ]);
  });

  it("does not leak input values in the validation error message", async () => {
    const { mutation } = renameTrip();
    const error = await mutation.execute(member, { tripId: "secret-id", name: 42 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(InvalidInputError);
    expect(String((error as Error).message)).not.toContain("secret-id");
  });
});
