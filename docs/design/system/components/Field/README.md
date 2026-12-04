# Field

Text, money and date inputs.

## Anatomy
Label (`label`) above a 52px square input with a 2px `ink` border on `surface-raised`; optional `฿` prefix or trailing icon; help in `small` `ink-muted`. Focus: the `focus` ring. Error: border goes 3px and a `tomato` strip with an alert icon states the fix.

## Consumer provides
`<label class="tp-field">` with `.tp-field__label`, `.tp-input` around a real `<input>` (16px, so iOS doesn't zoom), and `.tp-field__help` or `.tp-field__error`. Add `tp-field--error` and `aria-invalid` on errors, and a summary banner above the form when there are two or more.

## Code variant
The Trip's 3-letter code (S03 look, S17): 64px tall, the display face at 34px, extra-bold, letters spaced 0.14em, upper case. Same label, help and error as any Field. `Field variant="code"`.
