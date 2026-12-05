import { protectedResourceMetadata } from "@/server/oauth/http";

export const dynamic = "force-dynamic";

/** SUC-29 RFC 9728 metadata for the MCP endpoint, at the root form. */
export function GET() {
  return protectedResourceMetadata();
}
