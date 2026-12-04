# Trip Puan v1 screen inventory

Approved 2026-12-04. From [v1-flows.md](v1-flows.md). "Both" means the same screen in the LIFF app and on the website; sheets slide up over the screen they open from.

## Setup

| # | Screen | Surface | Flow | States |
|---|---|---|---|---|
| S01 | Sign in | website only | 1 | default, signing in, sign-in failed |
| S02 | All trips (also the trip switcher) | both | 2 | first time (empty, with a Create trip call to action), tiles grouped as current / upcoming / closed, loading |
| S03 | Create trip | both | 2 | details step (name, destination, dates), look step (3-letter code that follows the destination's main airport, e.g. Mumbai → BOM, until the creator types their own, with a link back to the suggestion; 36 colour themes in 6 families plus a hue-and-tone mixer; 84 stickers in 6 tabs; shuffle; live preview), money step (Money holder, PromptPay ID, Collection rounds per person with amount and due date, per-person total), field errors, saving |
| S04 | Invite | both | 3 | share to LINE, copy link, just created (first view), manage the link (Trip creator), link turned off, new link made |
| S05 | Join trip (preview) | both | 3 | preview with Join, claim a Name-only Member (joining as someone new is preselected), already a Member (goes to Trip home), invite invalid, Trip closed |

## Trip home (one screen, its body changes by phase)

| # | Screen | Surface | Flow | States |
|---|---|---|---|---|
| S06a | Trip home, Pre-trip | both | 4, 5 | no Collection yet, open Collections with who has paid, you owe, Slip waiting, Slip rejected (with reason), you paid, Slip waiting for approval (Money holder: count on the หน้าทริป tab and a รออนุมัติ block, in place of a LINE message; decided 4 Dec 2026) |
| S06b | Trip home, Trip | both | 6, 7 | Pool balance, recent expenses, Shortfall banner, items waiting for approval (Money holder badge and count on the หน้าทริป tab, in place of a LINE message; decided 4 Dec 2026); spending section "ใช้ไปกับอะไร" (SUC-25): no expenses yet, one expense, by category, by day, plain numbers by category and by day, during a Shortfall, long category names with the rest folded into "อีก n หมวด" |
| S06c | Trip home, Settling | both | 8 | Settlement started with "แชร์ในกลุ่ม" for C6 (Trip creator or Money holder, first view), share picker (sends C6), your transfers to pay or receive, overall progress with "แชร์ความคืบหน้าในกลุ่ม" (C7) |
| S06d | Trip home, Closed | both | 9 | read-only summary with "แชร์ในกลุ่ม" (C7 Trip closed), celebration on first view after closing |

## Money

| # | Screen | Surface | Flow | States |
|---|---|---|---|---|
| S07 | New Collection (sheet) | both | 4 | amount, due date, field errors, saving |
| S08 | Collection detail | both | 4, 5 | paid / not yet per Member, overdue, record a payment by hand (Trip creator or Money holder, sheet; part payments), recorded, Collection created with "แชร์ในกลุ่ม" (sends C2), share picker |
| S09 | Pay (sheet) | both | 5 | PromptPay QR with amount, save QR, "I've paid, upload slip" |
| S10 | Slip check | both | 5 | uploading, reading the QR, sent to Money holder (the normal outcome), confirmed by the Money holder (celebration), rejected with reason, QR unreadable, already used |
| S11 | Add expense (sheet) | both | 6, 7 | from Pool or "I paid with my own money" (Advance), split across all or chosen Members, category (one, required, preselected with the last used or อาหาร), field errors, saving, add a category (Trip creator), category added |
| S12 | Pool log | both | 6, 7 | list of money in and out, empty, filtered, filtered by category (from the Trip home chart) |
| S13 | Expense detail | both | 6, 7 | waiting for approval, approved, rejected; approve and reject actions for the Money holder; reject sheet with a required reason |
| S14 | Approvals (Money holder) | both | 5, 6, 7 | slips to review, Slip flagged (QR unreadable), confirm the amount received (sheet; starts at what is owed), received less (part paid, the rest still owed), received more (recorded in full, the excess counts toward that Member's Balance; decided 4 Dec 2026), reject sheet with a required reason, reason missing, after rejecting, expenses and Advances to approve, all clear |
| S15 | Settlement transfer (sheet) | both | 8 | pay: QR and "mark as sent"; receive: "confirm received"; done (with "แชร์ในกลุ่ม" for C7 progress) |

## People and settings

| # | Screen | Surface | Flow | States |
|---|---|---|---|---|
| S16 | Members | both | 3, 8 | list with Balance and role, Money holder marked; Trip creator view: add a name-only Member, Member sheet (make Money holder, remove), cannot remove (money recorded), confirm remove, removed |
| S17 | Trip settings (Trip creator) | both | 2 | edit name, destination, dates, look (code, colour, sticker), Money holder and PromptPay ID; change the Money holder (until the first confirmed payment), Money holder locked |
| S18 | Account | website only | 1 | profile from LINE, sign out |

## Shared states

| # | Screen | Surface | States |
|---|---|---|---|
| S19 | Not found or no access | both | not a Member, Trip deleted, bad link |
| S20 | Offline or error | both | retry |

## LINE chat cards (bot messages and share cards)

Share cards are sent by a person, not the bot: they tap "แชร์ในกลุ่ม" in the app, LIFF shareTargetPicker opens, and LINE sends the card as their own message, so it uses no bot quota (decided 4 Dec 2026). The bot pushes only payment reminders (C3).

| # | Card | Sent to | Flow |
|---|---|---|---|
| C1 | Trip invite | group | 3 |
| C2 | Collection started (share card: shared by the Trip creator or Money holder from S08, decided 4 Dec 2026) | group | 4 |
| C3 | Payment reminder | group, before the due date | 5 |
| C4 | Slip confirmed (reference only: not sent automatically, decided 4 Dec 2026) | group | 5 |
| C5 | Needs your approval (reference only: not sent; the Money holder sees the count in the app and in the bot's 1:1 สถานะ reply, decided 4 Dec 2026) | Money holder, 1:1 | 5, 6, 7 |
| C6 | Settlement started (share card: shared from S06c, decided 4 Dec 2026) | group | 8 |
| C7 | Settlement progress and Trip closed (share cards: shared from S06c, S15 or S06d, decided 4 Dec 2026) | group | 8, 9 |
| C9 | Pool card spending bars (reference for the bot's pool card, SUC-18; its Flex JSON is in `docs/design/bot-replies-v1.html`) | group | 6 |

Totals: 20 screens (Trip home counted once, with four phase states) and 7 chat cards, plus the C9 reference for the pool card's spending bars.
