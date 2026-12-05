import { handleToken } from "@/server/oauth/http";

export const dynamic = "force-dynamic";

/** SUC-29 OAuth token endpoint (authorization_code with PKCE, refresh_token). Public client: no secret. */
export function POST(request: Request) {
  return handleToken(request);
}
