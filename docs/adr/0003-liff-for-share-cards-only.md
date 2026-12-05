# Use the LIFF SDK in the browser for share cards only

Date: 2026-12-05. Status: accepted. Amended 2026-12-05 for SUC-42 ("Starting LIFF on the endpoint", proposed until the phone spike passes and security has reviewed it). Superseded in part by ADR 0005: with `LIFF_SIGN_IN` on, the sign-in page reads the LIFF ID token and sends it to our server.

## Context

Collection started (C2), Settlement started (C6) and Settlement progress (C7) are share cards: a person taps "แชร์ในกลุ่ม" and LINE sends the card as their own message, so the bot uses no push quota (decided 4 Dec 2026). Only LIFF `shareTargetPicker` can send a Flex card as the person. It runs in the browser and needs the LIFF ID there, but the architecture page allowed no `NEXT_PUBLIC_` variables.

## Decision

- `src/lib/liff.ts` is the one place that loads the LIFF SDK. It imports it on first use, and on the LIFF endpoint inside LINE when opened from a liff.line.me link (see below). Never on the server or in the first load of any other page. It calls `liff.init({ liffId })` once per page load and exposes only `canShareToLine` and `shareToLine`, plus the one ID-token read ADR 0005 allows.
- The LIFF ID comes from `NEXT_PUBLIC_LIFF_ID`, the one `NEXT_PUBLIC_` variable. It is a public ID, not a secret: it is in every `https://liff.line.me/<id>` link. A blank or malformed value means "no LIFF".
- LIFF never signs anyone in by itself. We never call `liff.login()`, and never read or send the LIFF access token. The ID token is read and sent to our server only as ADR 0005 says, on the sign-in page with `LIFF_SIGN_IN` on. With it off, no LIFF token is ever read or sent. Our session always comes from our server (ADR 0002, ADR 0005).
- Where the picker isn't available (outside LINE, no LIFF ID, any LIFF error), the share button falls back to LINE's share URL (`https://line.me/R/share?text=...`), which sends text only.

### Starting LIFF on the endpoint (SUC-42)

Since #103, `liff.init` runs only when the URL fragment holds LINE's tokens. The proxy answered `?liff.state=` with a server redirect, so the SDK never ran on the endpoint and never saved its session. After any in-app navigation or full page load, the share buttons fell back to the share URL.

1. **The endpoint.** This is `/` with `liff.state`, inside LINE only (the proxy's `isInsideLine` user-agent check), with a well-formed LIFF ID.
   - The proxy doesn't redirect, and doesn't send the person to sign-in either. `/` renders only a small client entry: no Trip data and no session check, since it shows nothing private.
   - The entry checks the target with `liffStateTarget`. An invalid target does `location.replace("/")` without the SDK, so the SDK never follows a `liff.state` we refused.
   - With a valid target, the entry calls `liff.init`. The SDK makes its own redirect to the path and saves its LIFF session in browser storage. This is LINE's documented LIFF flow.
   - Outside LINE, or with no LIFF ID, the proxy redirects as today.
2. **`liff.ts`.**
   - On the endpoint, `liff.init` never returns. The SDK (2.32.0) saves its session, then does `location.replace` to the `liff.state` path and waits forever.
   - So on the endpoint, `tp:liff-init-pending` holds the SHA-256 of the checked target instead of `"1"`. Never the target itself: an Invite link carries its token there. A page load at exactly that path is the SDK's own redirect, which comes only after it saved its session: that load sets `tp:liff-session`.
   - Anywhere else, a successful init sets `tp:liff-session`.
   - On later loads in that tab, init is allowed when the fragment has LINE's tokens or that flag is set. The SDK reuses its saved session and doesn't log in.
3. **No change** to `canShare`, the fallback, or `shareToLine`.

**The no-loop guarantee from #103 still holds:**

- `tp:liff-init-pending` stays. Set to `"1"`, it means an init left the page: LIFF never starts again in that tab. No path equals `"1"`.
- A login hop comes back to the endpoint, not the target. Finding the pending flag set, the endpoint resets it to `"1"` and does a plain `location.replace(target)` with no SDK.
- So a tab makes at most one LINE login hop, ever.

On the endpoint, `liff.init` may let the SDK keep its own LIFF session (its tokens) in browser storage. We never read it, and it is never sent to our server. The one exception is ADR 0005's ID-token read, behind `LIFF_SIGN_IN`.

## Consequences

- `@line/liff` is a browser dependency, pinned to an exact version.
- The LIFF app needs `shareTargetPicker` turned on in the LINE Developers console, and its endpoint must cover the pages that share.
- Outside LINE, people share a text message with the link instead of the card.
- The picker needs `liff.isLoggedIn()` as well as `isApiAvailable("shareTargetPicker")`. LIFF logs people in by itself only when the page is opened through the `https://liff.line.me/<LIFF ID>/…` URL, not when the endpoint URL is opened directly in LINE's in-app browser. So pages that share must be reached through the LIFF URL (bot links, the C1 card). Reached any other way, they quietly fall back to the share URL.
- `LIFF_SIGN_IN` (ADR 0005) doesn't change bot links: they use the LIFF URL whenever a LIFF ID is set, so bot-opened pages keep the share picker with the switch on or off.
- SUC-42 risks:
  - The SDK reusing its saved session across page loads isn't documented. Do a one-hour spike on a phone first (iOS and Android: open from a bot link, navigate, reload, share).
  - When LIFF's session expires, a tab takes its one login hop. After that it falls back to the share URL.
  - About 100 KB of SDK loads on the endpoint, inside LINE only.
  - Open redirect: `liff.state` is checked with `liffStateTarget` before the SDK follows it. The SDK reads `liff.state` itself, so its reading and ours must agree. Paths are same-site only, no `//`, no backslash, no nested `liff.state`.

## Questions for security

1. Is it safe for `/` with `liff.state` inside LINE to skip the proxy's sign-in redirect and render only the client entry (no data, no session read)?
2. The SDK follows `liff.state` itself after we check it. Is a check first, then the same raw value left for the SDK, enough? Or must the entry rewrite `liff.state` to our parsed target before `liff.init`, to rule out the two parsers disagreeing?
3. Is the SDK's LIFF session in browser storage (access and ID tokens, which we never read here) acceptable, given that ADR 0005 may read the ID token from it?
4. `tp:liff-session` and `tp:liff-init-pending` sit in sessionStorage, so any script on the page can set them. The worst case we see is one extra login hop or a fallback to text. Do you agree?
