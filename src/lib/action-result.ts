/**
 * What a Server Action returns to a form. Next.js hides thrown error messages in production, so
 * actions return failures instead of throwing. Issues carry field paths and codes, never the
 * submitted values. Types only: safe to import from client components.
 */
export type ActionIssue = { path: string; code: string };

export type ActionResult<Data = undefined> =
  | { ok: true; data: Data }
  | { ok: false; error: "invalid"; issues: ActionIssue[] }
  | { ok: false; error: "forbidden" | "failed" };
