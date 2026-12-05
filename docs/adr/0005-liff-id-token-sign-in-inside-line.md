# Inside LINE, sign in with the LIFF ID token, behind one switch

Date: 2026-12-05. Status: proposed (SUC-44), waiting on security review and the SUC-42 phone spike. Supersedes in part ADR 0003 ("LIFF never signs anyone in").

## Context

On 5 Dec 2026, friends who opened an Invite link in LINE on iOS couldn't sign in. The web sign-in (ADR 0002) kept the attempt in a browser cookie, and LINE's in-app browser hops to the LINE app and back in a browser that doesn't have it.

The current fix keeps the attempt on the server and, when the cookie is missing, asks "เข้าสู่ระบบเป็น <LINE name>?" before opening the session (`src/server/auth/web-login.ts`). It accepts a LOW risk: someone who intercepts the callback URL, and gets to it before the person does, could finish the sign-in.

A page opened inside LINE through the LIFF URL (`https://liff.line.me/<LIFF ID>/…`) is already logged in to LIFF, so the LIFF SDK can hand the page an ID token with no redirect at all. LINE's docs say to send that ID token (not the decoded profile) to the server and check it with `POST https://api.line.me/oauth2/v2.1/verify` (`id_token`, `client_id`). Our `verifyIdToken` already does this for the web flow.

What LIFF does not give us (checked against LINE's LIFF and LINE Login references, 5 Dec 2026):

- **No caller-set nonce.** `liff.init()` takes only `liffId` and `withLoginOnExternalBrowser`; `liff.login()` takes only `redirectUri`; `liff.getIDToken()` takes nothing. LIFF runs its own login, so any `nonce` claim in the token is LIFF's, not ours. We can't bind the token to an attempt our server started.
- **No `jti`.** The verify endpoint returns `iss`, `sub`, `aud`, `exp`, `iat` and optional `nonce`, `amr`, `auth_time`, `name`, `picture`, `email`. No token ID.
- **One-hour life.** A LIFF ID token is valid for one hour after it is issued.

## Decision

### One switch

- `LIFF_SIGN_IN` is a server-only environment variable. Exactly `on` turns the LIFF path on; anything else, or unset, is off. Default off.
- It also counts as off when `NEXT_PUBLIC_LIFF_ID` is blank or malformed, or when the LIFF ID's channel part (before the dash) isn't `LINE_LOGIN_CHANNEL_ID`. LIFF ID tokens carry the LIFF app's channel as `aud`, so a LIFF app on another channel could never pass the audience check.
- When off, every part of this ADR is inert: no LIFF step on the sign-in page, the token endpoint refuses, and Invite links are built exactly as today. The sign-in path is byte for byte today's.
- Turning it off needs no code change: set it on Vercel and redeploy the same commit (Vercel applies env changes on the next deployment).

### Links

PM decision, 5 Dec 2026. Part of this decision, reviewed with it.

- **Bot links** (`appLinks`) don't change with the switch. They keep today's rule: the LIFF URL whenever a LIFF ID is set.
- **Invite links** (`inviteLinkUrl`), switch off: exactly as today, `APP_ORIGIN/join/<token>`.
- **Invite links, switch on:** `https://liff.line.me/<LIFF ID>/join/<token>`. The URL is built when the Invite page is shown, so every link created or shared from then on uses it. The token, the `invites` row and the `/join/<token>` route don't change.
- **Links already sent** (`APP_ORIGIN/join/<token>`) keep working through today's path. Nothing is rewritten or redirected.
- **How it opens:** inside LINE, the LIFF URL opens our endpoint with `liff.state=/join/<token>`; the proxy sends it to `/join/<token>` (ADR 0003, SUC-42). A signed-out friend goes to `/sign-in?returnTo=/join/<token>`, where the LIFF step below runs. Outside LINE, LINE sends the link to the same place and the friend gets today's web sign-in.
- **Fallback:** if LIFF doesn't start or the token check fails, the sign-in page falls back to today's redirect sign-in (see "Never a dead screen"). The friend still reaches the join screen.
- **One rule, one place:** the switch check (value, LIFF ID shape, channel match) lives in one server module. The sign-in page gate, the token endpoint and `inviteLinkUrl` all read it, so the link and the sign-in can't disagree.
- The Invite token goes through `liff.line.me` as part of the URL. LINE already carries it today, because the link is shared in LINE chats.

### Who takes the LIFF path

Only a person on the sign-in page, inside LINE, in a tab opened through the LIFF URL. Every other browser keeps the web redirect sign-in (ADR 0002) exactly as it is.

- **Server gate** (`/sign-in`): switch on, the request's user agent is LINE's (`isInsideLine`), no `error` in the query, and no valid session. Otherwise the page behaves as today: inside LINE it redirects to `/auth/line/start`, elsewhere it shows the sign-in screen.
- **Browser gate** (the LIFF step on that page): LIFF may start in this tab under ADR 0003's rules (the URL fragment has LINE's tokens, or `tp:liff-session` is set; `tp:liff-init-pending` is not), `liff.isInClient()` and `liff.isLoggedIn()` are true, and `liff.getIDToken()` returns a token. The step never calls `liff.login()`, so it can't cause a LINE login hop.
- The tab must not have tried the LIFF step before (`tp:liff-sign-in-tried` in sessionStorage, set before the POST). This stops a loop if a session somehow isn't kept: the second visit goes straight to the redirect sign-in.

### Never a dead screen

- With the gates passed, the page renders the usual sign-in screen with its "Log in with LINE" button already pointing at `/auth/line/start`, and runs the LIFF step on top.
- Any failure (SDK won't load, init throws, no token, any refusal from the server, a network error) or a 5-second deadline for the whole step does `location.replace(startUrl)`: the existing redirect sign-in, which inside LINE signs in with no login screen.
- If JavaScript doesn't run at all, the button is still there.
- After the redirect sign-in, a failure lands on `/sign-in?error=…`, which shows the screen and never restarts either path (today's loop guard).

### The token check

The browser sends the ID token in the body of one POST: a Server Action, `signInWithLiff(idToken, returnTo)`. The server, in this order:

1. **Switch and shape.** Refuse when the switch is off. The token must be a string of three base64url parts, under 4 KB. `returnTo` goes through `safeReturnTo`.
2. **CSRF.** Next refuses cross-origin Server Actions. As in `src/app/auth/line/confirm/actions.ts`, we also check `Origin` against `Host` ourselves and refuse on a missing or different Origin. The session cookie stays `SameSite=Lax`, `httpOnly`, `Secure`.
3. **Rate limit.** The call goes through the auth limit of the abuse-limits module (SUC-52) before anything reaches LINE.
4. **LINE verifies.** `verifyIdToken({ idToken, channelId: LINE_LOGIN_CHANNEL_ID })`, with no `nonce` (LIFF never let us set one). LINE checks the signature, issuer, audience and expiry. We check them again: `iss` is `https://access.line.me`, `aud` equals our LINE Login channel ID, `exp` is in the future, and `sub` is a LINE user ID.
5. **Fresh.** `iat` is at most 10 minutes old and at most 60 seconds in the future. (`iat` joins the parsed claims.) A token opened through the LIFF URL a moment ago passes. An older one kept in the SDK's storage fails and falls back to the redirect sign-in, which costs one silent hop.
6. **Single use.** Store `sha256(idToken)` (first 32 hex characters) as the row ID of a used-token row, with `createRow`. A 409 means the token was already used: refuse. The row is kept until the token's own `exp`, then the daily sign-in cleanup removes it. The insert is the atomic step: of two requests with the same token, only one gets past it.
7. **Existing session.** No session cookie: go on. A valid session for the same LINE user: keep it, open nothing, go to `returnTo`. A valid session for a different LINE user: refuse and keep the existing session. This path never switches accounts. (A stale or invalid cookie counts as no session.)
8. **Open the session** with the same `startSession(profile)` the LINE Login callback uses: `signInLineProfile` (with its LINE-only account check against pre-hijack), `users.createSession`, the secret in the httpOnly session cookie. Then go to `returnTo`.

No "เข้าสู่ระบบเป็น <name>?" screen on this path. There is no callback URL to intercept: the token comes from LIFF in this page and is posted from our own origin.

### What we keep and log

- **The ID token is never stored or logged.** It travels only in the POST body: never in a URL, cookie, our own browser storage, a database row or a log line. The server keeps only its hash, for replay. Errors use `LineAuthError`, which already scrubs every value we sent to LINE out of LINE's error text.
- **Logs** name the refusal only (`off`, `bad-shape`, `cross-origin`, `rate-limited`, `verify-failed`, `stale`, `replayed`, `other-session`) and whether the request came from LINE's browser (yes/no). Never the token, its hash, the LINE user ID or the name.
- **The LIFF access token is never read.** It's not our session and is never sent to our server. Our session is always an Appwrite session created by our server.

### Order of work

This depends on ADR 0003's SUC-42 change (`liff.init` on the LIFF endpoint, then `tp:liff-session`). Without it, the proxy's `liff.state` redirect drops LINE's tokens before the sign-in page loads. LIFF can then never start there, and every attempt falls back. So SUC-44 builds after SUC-42's endpoint change, and shares its phone spike.

### Which ADR governs what

- **ADR 0002:** the LINE Login redirect flow, our session, and account rules. It is the fallback for this path and the only path in every other browser.
- **ADR 0003:** loading and starting the LIFF SDK (where, when, the loop guards) and the share picker. It still says: never `liff.login()`, never the access token.
- **This ADR:** the one place a LIFF token leaves the SDK, which is `liff.getIDToken()` on the sign-in page when the switch is on, and everything the server does with it. The read lives in `src/lib/liff.ts` (ADR 0003's one SDK module), as a third export used only by the sign-in step.

## Consequences

- Inside LINE, with the switch on, a friend opening a fresh Invite link (or any bot link) is signed in without leaving the page. The iOS cookie problem and the confirm screen go away on this path. They stay on the fallback path, which is unchanged, and for Invite links sent before the switch was turned on.
- Invite links get longer when the switch is on (`liff.line.me/<id>/join/<token>`).
- **Residual risk, stated plainly.** Without a nonce or `jti`, a LIFF ID token is a bearer credential for about 10 minutes (our `iat` window). Anyone who steals one before its owner uses it could sign in as that person. Single use means the person's own sign-in burns it, normally within seconds. The ways to steal one are XSS or a third-party script on our pages (we load none), or reading the LIFF SDK's browser storage on the device.
- New additive schema, for dev-lead to apply: one table for used LIFF tokens (row ID = token hash, `expiresAt` datetime), plus a branch in `deleteExpiredSignIns`.
- New env var `LIFF_SIGN_IN` (Production / Preview / Development), default unset = off.
- The share picker (ADR 0003) is not affected by the switch: bot links keep the LIFF URL as today.
- Built in two PRs, both behind this switch: (1) the LIFF sign-in; (2) Invite links on the LIFF URL.
- LINE Developers console: the LIFF app must sit on the LINE Login channel `LINE_LOGIN_CHANNEL_ID`, with scopes `openid` and `profile`. Our authorize URL's `bot_prompt` doesn't apply on this path, so the LIFF app's own "Add friend option" should be set to match.

## Questions for security

1. With no caller nonce and no `jti`, is a token-hash single-use store plus a 10-minute `iat` window enough? Or should it be shorter (for example 2 minutes, accepting more fallbacks)?
2. We dropped a server-issued attempt value for the POST. It can't be bound to the token, so it would only repeat the Origin check. Do you want it anyway as defence in depth (an httpOnly cookie set by the sign-in route, single use, 5 minutes)?
3. Should the POST also send `user_id` to LINE's verify call, or check `amr`? We see no gain, since `sub` comes from the verified token.
4. A different LINE user while a session exists: we refuse and keep the old session. Should we instead end the old session (the person holding LINE is clearly someone else) and fall back to the redirect sign-in? This also applies to today's flow, which never compares the two.
5. Does LINE put `id_token` in the LIFF URL fragment on the endpoint? If so, the token also sits in the address bar and history for a moment. We render no third-party scripts and send no fragment anywhere, but is that enough?
6. The LIFF SDK keeps its tokens (ID and access) in browser storage, outside our control. Is that acceptable on pages that also hold our session (httpOnly, so not readable by script)?
7. Is skipping the "continue as <name>" confirm on this path right, given the Origin check and that the token can only come from LIFF in this tab?
8. Is the switch check enough as "server-only env var read per request, plus LIFF ID channel equals Login channel ID"? Or should turning it on also need a second key?
