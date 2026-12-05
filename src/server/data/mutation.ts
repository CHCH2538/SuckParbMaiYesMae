import "server-only";
import type { TablesDB } from "node-appwrite";
import { z } from "zod";

/**
 * The signed-in person making the change. `userId` is their LINE user ID. `signedInAt` (ISO time) is
 * when their current web session opened, i.e. their last LINE sign-in (SUC-48, fresh-sign-in.ts). It is
 * missing for actors that didn't sign in on the web (the bot), and they never count as freshly signed in.
 */
export type Actor = { userId: string; name: string; signedInAt?: string };

/**
 * What every mutation gets: who is acting (from the session cookie, never the request body) and the
 * database. Tests pass a fake `db`, so mutations never build their own Appwrite client.
 */
export type MutationContext = { actor: Actor | null; db: TablesDB };

export class ForbiddenError extends Error {
  constructor(mutation: string) {
    super(`Not allowed: ${mutation}`);
    this.name = "ForbiddenError";
  }
}

export class InvalidInputError extends Error {
  constructor(
    mutation: string,
    /** Paths and codes only, never the submitted values. */
    readonly issues: ReadonlyArray<{ path: string; code: string }>,
  ) {
    super(`Invalid input: ${mutation}`);
    this.name = "InvalidInputError";
  }
}

type MutationDefinition<Schema extends z.ZodType, Result> = {
  name: string;
  input: Schema;
  /** Required. Every permission rule for this change lives here. */
  authorize: (ctx: MutationContext, input: z.output<Schema>) => boolean | Promise<boolean>;
  run: (ctx: MutationContext, input: z.output<Schema>) => Promise<Result>;
};

export type Mutation<Result> = {
  name: string;
  execute: (ctx: MutationContext, rawInput: unknown) => Promise<Result>;
};

/** zod's own code, or for a custom issue the code it names in `params: { code }` ("past", "required"). */
function issueCode(issue: z.core.$ZodIssue): string {
  const named = issue.code === "custom" ? issue.params?.code : undefined;
  return typeof named === "string" ? named : issue.code;
}

/**
 * The only way to change data. Order is fixed: validate input, authorize, run.
 * `run` never sees unvalidated input and never runs for a refused actor.
 */
export function defineMutation<Schema extends z.ZodType, Result>(
  definition: MutationDefinition<Schema, Result>,
): Mutation<Result> {
  const { name, input, authorize, run } = definition;
  return {
    name,
    async execute(ctx, rawInput) {
      const parsed = input.safeParse(rawInput);
      if (!parsed.success) {
        throw new InvalidInputError(
          name,
          parsed.error.issues.map((issue) => ({ path: issue.path.join("."), code: issueCode(issue) })),
        );
      }
      if (!(await authorize(ctx, parsed.data))) throw new ForbiddenError(name);
      return run(ctx, parsed.data);
    },
  };
}
