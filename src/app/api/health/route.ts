import { canReachAppwrite } from "@/server/data";

export const dynamic = "force-dynamic";

/** Deploy check: is the app up, and can its server reach Appwrite? No details beyond ok/fail. */
export async function GET() {
  const appwrite = await canReachAppwrite();
  return Response.json(
    { status: appwrite ? "ok" : "degraded", appwrite: appwrite ? "ok" : "unreachable" },
    { status: appwrite ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
