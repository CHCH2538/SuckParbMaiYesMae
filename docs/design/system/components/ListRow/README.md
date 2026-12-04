# ListRow

The list row for expenses, Pool log entries, members and approvals.

## Anatomy
Lead (a square `sun` icon tile for money out, a round `ink` one for money in, or an avatar), title (`tp-row__t`) and meta (`tp-row__s`), then an amount (`amount-sm`) or a pill. Rows are 60px min, split by `line` hairlines.

## Consumer provides
`<ul class="tp-list"><li><a class="tp-row" href>…</a></li></ul>`; use a `<div>` for rows that don't open anything.
