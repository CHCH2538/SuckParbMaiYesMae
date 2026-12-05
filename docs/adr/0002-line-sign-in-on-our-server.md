# Sign in with LINE on our server, not through Appwrite's OIDC provider

Date: 2026-12-04. Status: accepted.

## Context

SUC-7 preferred Appwrite's generic OIDC provider for LINE Login, with a fallback of verifying the LINE ID token on our server. A spike against Appwrite Cloud (sgp, 2.7.x) found:

- The OIDC adapter reads LINE's userinfo endpoint and never reads the ID token. It sends no PKCE and no nonce.
- It always asks for the `email` scope. Our LINE channel isn't approved for email, and LINE may not accept Appwrite's JSON `state` value. Neither has been tested.
- The token flow (needed because Appwrite's cookies don't reach `*.vercel.app`) needs every app hostname registered as an Appwrite platform. A wildcard would let any Vercel app receive sign-in tokens.
- Inside LINE, we still need a server check of LINE ID tokens either way.

## Decision

Our Next.js server runs the LINE Login v2.1 flow itself: `state`, `nonce` and S256 PKCE, then the code exchange, then LINE's verify endpoint, then our own checks of `iss`, `aud`, `exp` and `nonce`. It then creates the Appwrite user, with ID = LINE user ID, and opens the session with the server API key (`users.createSession`). The session secret lives in an httpOnly cookie on our domain.

Inside LINE, the sign-in page goes straight to LINE Login, which signs in without a login screen in LINE's in-app browser. No LIFF SDK is needed for sign-in.

## Consequences

- One sign-in path for the browser and LINE, fully under our tests. No Appwrite OAuth provider or platform setup.
- The server API key needs `users.read`, `users.write` and `sessions.write`.
- Each environment's callback URL must be registered on the LINE Login channel. Preview URLs that change per branch can't sign in.
- The Appwrite user ID is the LINE user ID. That only works while the bot's Messaging API channel sits under the same LINE provider as the Login channel, because LINE user IDs differ per provider.
- With `LIFF_SIGN_IN` on, ADR 0005 adds a LIFF ID-token sign-in inside LINE for pages opened through the LIFF URL. This flow stays its fallback and the only flow everywhere else.
