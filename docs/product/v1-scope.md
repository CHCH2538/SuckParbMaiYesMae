# Trip Puan v1 scope

Decided 2026-12-04. Terms follow [GLOSSARY.md](../../GLOSSARY.md).

## Platform

- **Both surfaces:** a LIFF app opened from LINE chat, and a standalone website. Both use LINE Login, so a person has one identity across them.
- **Any Member can record spending.** The Money holder approves anything they did not record themselves.

## In v1

- All trips page and Create trip page
- Each Trip's look, chosen at creation and editable later: a 3-letter code, one of 36 colour themes or a mixed colour, and one of 84 stickers in 6 categories, with a shuffle button
- Several Trips per person, with a switcher
- Trip phases (Pre-trip, Trip, Settling) and Closed, which decide what the Trip home shows
- Collections with the same amount for every Member, planned as several rounds when the Trip is created (for example ฿2,000 then ฿3,000, ฿5,000 per person in total), with more added later
- Payment by PromptPay QR. The Slip is checked in the app (no outside service): the app reads the Slip's QR and blocks a Slip that was already used, and the Money holder confirms each payment against their bank app
- Pool expenses, split across all Members or a chosen subset
- Advances, approved by the Money holder
- Shortfall, shown when Pool spending exceeds what was collected (display only)
- Settlement, each transfer confirmed by the Member who receives it
- LINE bot messages: reminders, slip confirmed, settle-up

## Later

- Collections with a different amount per Member
- Receipt photos on expenses

## Out of v1

- Side expenses
- Left members (handled by hand)
- Itinerary
