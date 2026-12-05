import { protectedResourceMetadata } from "@/server/oauth/http";

export const dynamic = "force-dynamic";

/** SUC-29 RFC 9728 metadata, path-suffixed form for /api/mcp (clients try this one first). */
export function GET() {
  return protectedResourceMetadata();
}
