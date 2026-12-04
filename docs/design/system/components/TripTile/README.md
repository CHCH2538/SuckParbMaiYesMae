# TripTile

One tile per Trip on All trips, two per row; the Trip in progress gets a full-width tile.

## Anatomy
- Cover in the Trip's theme (`tp-trip--tomato|navy|sun|cobalt`): the destination code in `code-xl` bleeding off the bottom, an accent disc cut by the top-right corner, the Trip's sticker.
- Body: name (`heading` weight, 16px), dates and member count in `small` `ink-muted`, then one status pill saying what the viewer must do.
- The tile itself is square-cornered with a 2px `ink` border; hover lifts it into a hard `ink` shadow.

## Variants
`tp-tile--wide` (the Trip in progress, inside `<li class="wide">`), `tp-tile--closed` (cover greyed), `tp-tile--add` (dashed, round `sun` plus: Create trip).

## Consumer provides
A `<ul class="tp-tiles">` of `<li>` with one `<a class="tp-tile tp-trip--<theme>">` each, an `aria-label` summarising name, dates and status, and the cover marked `aria-hidden`. Group lists under กำลังเที่ยว / กำลังจะไป / ปิดทริปแล้ว.
