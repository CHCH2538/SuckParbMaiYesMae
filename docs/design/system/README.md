Trip Puan (ทริปป่วน) is a shared-money app for group trips, opened from a LINE group (LIFF) or on the web. Every Trip is a poster: Bauhaus primaries, giant route letters, one sticker, blob-faced friends. Money moments are loud and happy; everything else is plain and quick.

## Content fundamentals

- Write in Thai, casual and short, like a friend in the group chat: "จ่ายแล้ว", "ต้องจ่าย ฿10,000", "ชวนเพื่อนในกลุ่ม LINE มาร่วม". No polite particles (ครับ/ค่ะ) in UI text.
- Talk to the viewer as ฉัน/คุณ only when needed; mostly use names: "แพร (คนถือเงิน)".
- Say what to do, with the amount: a status pill reads "ต้องจ่าย ฿10,000", never just "ค้างชำระ".
- Use the glossary's Thai terms everywhere: ทริป, สมาชิก, คนถือเงิน, กองกลาง, รอบเก็บเงิน (เก็บเงินรอบที่ 1), รายจ่าย, สำรองจ่าย, เงินกองกลางขาด, เคลียร์เงิน, สลิป, ยอด.
- Money is written `฿10,000`: baht sign first, comma thousands, no decimals unless a Slip has them; negatives `−฿770` with a true minus.
- Dates are Thai short: `3–7 เม.ย.`, `15 ม.ค.`; add the Buddhist year (2570) only in inputs.
- No emoji in text. Emoji appear only as stickers (see Iconography).

## Visual foundations

**Colour.** Four primaries on paper: `cobalt`, `sun`, `tomato` and `navy`, on `surface` (paper `#F4EFE6` by day, night navy in the dark theme). Text is `ink`; secondary text `ink-muted`. Use colour in big flat fields, not tints.
- Each Trip takes one theme: `tp-trip--tomato`, `--navy`, `--sun` or `--cobalt`. A theme sets `--bg` (the field), `--fg` (text on it), `--ac` (accent discs and the primary button's offset shadow) and `--mg` (the giant code). The Trip's colour fills its tile cover, Pool hero and chat-card head; the rest of the screen stays `surface`.
- `sun` means joy and money done. `tomato` means attention, always as a fill with `on-tomato` text.
- `line-green` is LINE's and appears only on LINE buttons.

**Type.** `display` (Unbounded 800) for codes and amounts only: `code-xl`, `amount-lg`, `amount-md`, `amount-sm`, with tabular figures and the `฿` set at half size, raised (`.tp-amt .cur`). Everything Thai and every label is `text` (Anuphan): `title`, `heading`, `body`, `label`, `small`. Body copy is 16px; nothing goes below `small` (13px). Load both from Google Fonts: `Anuphan:wght@400;500;600;700` and `Unbounded:wght@600;700;800;900`.

**Shape.** Bauhaus, mixed: every area pairs straight and round, solid and outline, big and small, so no single shape takes over.
- Straight (`radius-0`): the primary button, inputs, banners, trip tiles, square badges, step segments.
- Round (`radius-full`): pills, secondary buttons, avatars, accent discs, the add-trip plus, every glass surface.
- Sheets get `radius-lg` top corners; the QR frame `radius-sm`.
- Decoration is geometric and cut by edges: a disc bleeding off a corner, one outlined square, half-rounds, rules. Never a triangle field, never all circles, never all squares.

**Surfaces.** No floating cards: group with a 2px `ink` rule on top (`tp-sec`). Borders are 2px `ink` on controls, 1px `line` between rows. Shadows are flat and hard (`shadow-offset`, `shadow-hard`); the only soft shadows sit under glass (`shadow-glass`) and sheets (`shadow-sheet`).

**Glass.** Clear-lens liquid glass, always round, only where it floats over bold type or colour: the trip switcher, tab bar, toast, pay dock and website background lenses. See the `Glass` component.

**Motion.** Quick and physical. Ease-out `cubic-bezier(.23,1,.32,1)` for most things (0.16s presses, 0.5s colour changes), `cubic-bezier(.32,.72,0,1)` for sheets, a springy `cubic-bezier(.34,1.56,.64,1)` for pops. Celebration (drawn tick, stamp, confetti in the four primaries and three shapes) plays only when money is done: Slip verified, Settlement done, Trip closed. Avatars breathe and blink. Everything stops under `prefers-reduced-motion`.

**Focus and states.** Every interactive element shows a 3px `focus` ring with a 3px offset. Hover lifts tiles 2px into a hard shadow; pressing the primary button slides it into its shadow. Status is always a word plus an icon, never colour alone.

**Layout.** App screens are 360 to 430px wide with 16px (`space-4`) side padding; sections sit `space-5` apart; the main action is a full-width primary button pinned above the safe area. Lists of Trips are two-column tiles; everything else is single-column.

## People

Members are blobatars (blobatar.dev, MIT): a blob face generated from the name, never a photo. Unpaid members are an `ink` outline with idle eyes; paid members fill with a primary head and smile. See `Avatar`.

## Iconography

- Icons are Lucide-style outline glyphs on a 24px grid, drawn with `stroke-width: 2.25`, square caps and mitre joins (class `tp-ico`), so they match the straight Bauhaus shapes. In code use `lucide-react` with `strokeWidth={2.25}` `strokeLinecap="square"` `strokeLinejoin="miter"`.
- Sizes: 20px default, 14px in pills, 26px in the add-trip plus.
- Stickers are Fluent 3D emoji (Microsoft, MIT) from the Stickers group, die-cut with `tp-stk`: one per Trip and one per celebration. Never inline emoji characters in text.

## Ground rules for building screens

- One `tp-btn--primary` per screen; secondary actions are round.
- The Trip home shows the Trip's colour once, at the top (`tp-hero`); the rest stays on `surface`.
- QR codes and LINE chat cards keep their fixed light colours in the dark theme.
- Check both themes: `ink`, `ink-muted` and `cobalt-text` hold 4.5:1 on `surface` and `surface-raised` in each. The one known miss is `on-line-green` (2.3:1), kept because LINE's button guideline requires white.
