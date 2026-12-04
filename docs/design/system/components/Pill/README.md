# Pill

Short status labels on tiles, rows and cards. Always a word, often an icon: never colour alone.

## Variants
- `tp-pill--paid`: solid `ink` with a tick. Paid, confirmed, approved.
- `tp-pill--unpaid`: dashed outline. Owes money; say the amount.
- default outline with `clock`: waiting for the Money holder.
- `tp-pill--sun`: the current phase (ระหว่างทริป).
- `tp-pill--alert`: `tomato` fill. Overdue, rejected, Shortfall.

## Consumer provides
`<span class="tp-pill tp-pill--<variant>">`, an optional `.tp-ico`, then the text in `small` (13px). Keep it to four words. An amount inside a pill or button is set in the label font with the ฿ on the baseline (plain `฿10,000`); the display face is only for amounts at `amount-sm` and up.
