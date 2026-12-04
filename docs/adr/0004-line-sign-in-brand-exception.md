# Keep LINE's white-on-green on the Log in with LINE button only

Date: 2026-12-05. Status: accepted.

## Context

LINE's own green is `#06C755`. White text on it is 2.26:1, well under the 4.5:1 that WCAG 2.2 AA asks for 16px bold text (audit finding C-2, A-1). Every LINE-green button in the app used white: the sign-in button, "แชร์ในกลุ่ม" (share to the group) and the invite buttons.

LINE's brand rules ask for white text on green for the official "Log in with LINE" button. They do not cover our own buttons that only use LINE's green to say "this goes to LINE".

Navy (`#0A0F2C`, the app's navy and Paper ink) on `#06C755` is 8.33:1.

## Decision

- The `line` button variant is navy text on LINE green (`on-line-green`, 8.33:1). Every LINE-green button uses it, including sharing to the group.
- A separate `lineBrand` variant keeps white on LINE green (`on-line-green-brand`). Only the official Log in with LINE button on the sign-in page uses it. This is a known AA exception, kept because LINE's brand rules require it.
- No other screen or component may use `lineBrand` or `on-line-green-brand`.

## Consequences

- The sign-in button stays below AA contrast. Its label stays bold and at least 16px, as the Button already sets it.
- Until the sign-in page moves to `lineBrand`, it shows navy text, which is accessible and acceptable in the meantime.
- If LINE's brand rules change or allow a darker label, drop `lineBrand` and use `line` everywhere.
