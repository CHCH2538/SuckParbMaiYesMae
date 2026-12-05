import { authorizationServerMetadata } from "@/server/oauth/http";

export const dynamic = "force-dynamic";

/** SUC-29 RFC 8414 authorization server metadata. */
export function GET() {
  return authorizationServerMetadata();
}
