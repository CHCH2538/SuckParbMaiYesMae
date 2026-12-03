# Trip Puan v1 scope

Decided 2026-12-04. Terms follow [GLOSSARY.md](../../GLOSSARY.md).

## Platform

- **Both surfaces:** a LIFF app opened from LINE chat, and a standalone website. Both use LINE Login, so a person has one identity across them.
- **Any Member can record spending.** The Money holder approves anything they did not record themselves.

## In v1

- All trips page and Create trip page
- Several Trips per person, with a switcher
- Trip phases (Pre-trip, Trip, Settling) and Closed, which decide what the Trip home shows
- Collections with the same amount for every Member
- Payment by PromptPay QR, with the Slip checked through SlipOK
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
