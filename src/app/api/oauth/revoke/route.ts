import { handleRevoke } from "@/server/oauth/http";

export const dynamic = "force-dynamic";

/** SUC-29 token revocation (RFC 7009): revoking a token ends its whole Claude connection. */
export function POST(request: Request) {
  return handleRevoke(request);
}
