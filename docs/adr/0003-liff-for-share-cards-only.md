# Use the LIFF SDK in the browser for share cards only

Date: 2026-12-05. Status: accepted.

## Context

Collection started (C2), Settlement started (C6) and Settlement progress (C7) are share cards: a person taps "แชร์ในกลุ่ม" and LINE sends the card as their own message, so the bot uses no push quota (decided 4 Dec 2026). Only LIFF `shareTargetPicker` can send a Flex card as the person. It runs in the browser and needs the LIFF ID there, but the architecture page allowed no `NEXT_PUBLIC_` variables.

## Decision

- `src/lib/liff.ts` is the one place that loads the LIFF SDK. It imports it on first use (never on the server or in the first load), calls `liff.init({ liffId })` once, and exposes only `canShareToLine` and `shareToLine`.
- The LIFF ID comes from `NEXT_PUBLIC_LIFF_ID`, the one `NEXT_PUBLIC_` variable. It is a public ID, not a secret: it is in every `https://liff.line.me/<id>` link. A blank or malformed value means "no LIFF".
- LIFF never signs anyone in. We never call `liff.login()`, and never read or send the LIFF access token or ID token. Sign-in stays our server's LINE Login (ADR 0002).
- Where the picker isn't available (outside LINE, no LIFF ID, any LIFF error), the share button falls back to LINE's share URL (`https://line.me/R/share?text=...`), which sends text only.

## Consequences

- `@line/liff` is a browser dependency, pinned to an exact version.
- The LIFF app needs `shareTargetPicker` turned on in the LINE Developers console, and its endpoint must cover the pages that share.
- Outside LINE, people share a text message with the link instead of the card.
- The picker needs `liff.isLoggedIn()` as well as `isApiAvailable("shareTargetPicker")`. LIFF signs people in by itself only when the page is opened through the `https://liff.line.me/<LIFF ID>/…` URL, not when the endpoint URL is opened directly in LINE's in-app browser. So pages that share must be reached through the LIFF URL (bot links, the C1 card); reached any other way, they quietly fall back to the share URL.
