# PoolHero

The Pool balance at the top of the Trip home, on the Trip's own colour.

## Anatomy
Label (`label`), amount (`amount-lg`, the `฿` set small and raised), a progress bar at 72% width, a sub line. Decor: an accent disc rising from the bottom-right and one outlined square: curve and straight in one block.

## Consumer provides
`<div class="tp-hero tp-trip--<theme>">` with `.tp-hero__label`, `.tp-hero__amt.tp-amt`, an optional `.tp-bar` with `--f`, and `.tp-hero__sub`. One per screen.
