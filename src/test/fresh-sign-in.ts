import type { MutationContext } from "@/server/data/mutation";

/**
 * The same context, its actor signed in with LINE just now: for changes that need a fresh sign-in
 * (SUC-48, fresh-sign-in.ts), such as accepting the Money holder role in a test's setup.
 */
export const signedInJustNow = (ctx: MutationContext): MutationContext => ({
  ...ctx,
  actor: ctx.actor && { ...ctx.actor, signedInAt: new Date().toISOString() },
});
