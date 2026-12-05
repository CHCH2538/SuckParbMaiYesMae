import { getDataContext } from "@/server/data";
import { getMyDataFor } from "@/server/data/account-export";
import { checkLimit, EXPORTS_PER_MINUTE } from "@/server/limits";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Download my data (SUC-54). Auth: the session; signed out gets 401. Only the signed-in person's own
 * data (getMyDataFor), as one JSON file the browser saves. Never cached.
 */
export async function GET() {
  const ctx = await getDataContext();
  const data = ctx.actor && (await checkLimit(ctx.db, "export", ctx.actor.userId, { perMinute: EXPORTS_PER_MINUTE })) ? await getMyDataFor(ctx) : null;
  if (!ctx.actor) return new Response(null, { status: 401, headers: NO_STORE });
  // Each export reads every Trip the person is in: a few a minute is plenty for a person, not for a script.
  if (!data) return new Response(null, { status: 429, headers: { ...NO_STORE, "Retry-After": "60" } });
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      ...NO_STORE,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="trip-puan-my-data-${data.exportedAt.slice(0, 10)}.json"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
