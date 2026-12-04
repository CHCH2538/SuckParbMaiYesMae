# Button

Buttons for every action. One primary per screen.

## Variants
- `tp-btn--primary`: the one main action. Square (`radius-0`), `ink` fill, a flat `shadow-offset` block in the Trip's accent (`--ac`, falls back to `sun`). Pressing slides it into its shadow.
- `tp-btn--secondary`: round outline in the current text colour. Second actions: copy link, save QR.
- `tp-btn--accent`: round `sun` fill. Money moments inside a sheet or chat card (Pay ฿10,000).
- `tp-btn--line`: LINE green, only for Sign in with LINE and Share to LINE.
- `tp-btn--ghost`: underlined text. Skip, cancel, see all.
- `tp-iconbtn`: 44px round icon button with an `aria-label`.

## Consumer provides
An `<a>` or `<button>` with `class="tp-btn tp-btn--<variant>"`, an optional leading `.tp-ico`, and the label. Add `tp-btn--block` to fill the width (screen footers), `tp-btn--sm` inside cards. Busy: `aria-disabled="true"` and a `.tp-spin` before the label.

## Do / don't
- Do pair a square primary with round secondaries in one footer: the shape rule wants both.
- Don't put two primaries on one screen, and don't use `line` for anything that isn't LINE.
