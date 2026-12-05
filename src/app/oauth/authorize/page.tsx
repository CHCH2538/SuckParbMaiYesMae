import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Banner, buttonVariants, ResultState, Section, TopBar } from "@/components/tp";
import { requireActor } from "@/server/auth/session";
import { AUTHORIZATION_PARAMS, checkAuthorizationRequest, type RawParams } from "@/server/oauth/authorization-request";
import { isLoopbackRedirect } from "@/server/oauth/client-metadata";
import { format, getStrings } from "@/strings";
import { allowAction, denyAction } from "./actions";
import { ConsentForm } from "./_components/consent-form";

export const metadata: Metadata = { title: getStrings().claudeConnection.consent.pageTitle, robots: { index: false, follow: false } };

/** The query as it came, arrays included, for coming back here after sign-in. */
function searchOf(query: RawParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) for (const v of [value ?? []].flat()) search.append(key, v);
  return search.toString();
}

/**
 * SUC-29 consent for a Claude connection. Behind sign-in (the proxy sends a signed-out person through
 * LINE Login and back here). The request is checked on the server first: a client that isn't Claude's
 * or a redirect URI its document doesn't list gets this page, never a redirect. Asked every time, even
 * when a connection already exists. Framing is refused for every page (next.config.ts:
 * frame-ancestors 'none', X-Frame-Options DENY), so it can't be clickjacked.
 */
export default async function AuthorizePage({ searchParams }: PageProps<"/oauth/authorize">) {
  const query = await searchParams;
  const actor = await requireActor(`/oauth/authorize?${searchOf(query)}`);
  const t = getStrings().claudeConnection.consent;
  const checked = await checkAuthorizationRequest(query);

  if (!checked.ok) {
    const text = checked.error === "client" ? t.notClaude : t.invalid;
    return (
      <main className="flex flex-1 flex-col pb-8">
        <ResultState
          as="h1"
          tone="error"
          icon={ShieldX}
          title={text.title}
          body={text.body}
          className="flex-1"
          action={
            <Link href="/" className={buttonVariants({ block: true })}>
              {getStrings().errors.toMyTrips}
            </Link>
          }
        />
      </main>
    );
  }

  const { client, redirectUri, scopes } = checked.request;
  // Only the request's own names, as single values, go back to the actions (which check them again).
  const params = Object.fromEntries(AUTHORIZATION_PARAMS.flatMap((name) => (typeof query[name] === "string" ? [[name, query[name]]] : [])));
  const loopback = isLoopbackRedirect(redirectUri);

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={t.pageTitle} />
      <h2 className="m-0 mt-space-4 text-heading [overflow-wrap:anywhere]">{format(t.title, { name: client.clientName ?? client.host })}</h2>
      <p className="m-0 mt-1 text-body font-semibold">{format(t.from, { host: client.host })}</p>
      <p className="m-0 mt-1 text-small text-ink-muted [overflow-wrap:anywhere]">{format(t.signedInAs, { name: actor.name })}</p>

      {loopback ? <Banner variant="info" title={t.loopback} className="mt-space-4" /> : null}

      <Section title={t.readTitle}>
        <p className="m-0 mt-2 text-body">{t.readBody}</p>
        <p className="m-0 mt-2 text-small text-ink-muted">{t.privacy}</p>
      </Section>

      <p className="m-0 mt-space-4 text-small text-ink-muted [overflow-wrap:anywhere]">{format(t.returnsTo, { host: new URL(redirectUri).host })}</p>

      <ConsentForm allowAction={allowAction.bind(null, params)} denyAction={denyAction.bind(null, params)} asksWrite={scopes.includes("trips:write")} />

      <p className="m-0 mt-space-4 text-center text-small text-ink-muted">
        <Link href="/account/claude" className="underline underline-offset-4">
          {t.manage}
        </Link>
      </p>
    </main>
  );
}
