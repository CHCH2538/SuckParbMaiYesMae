# Trip Puan v1 core flows

Approved 2026-12-04. Scope: [v1-scope.md](v1-scope.md). Roles: Trip creator, Member, Money holder (one person can be all three).

## Setup

1. **Sign in.** LIFF signs the person in automatically. On the website: "Sign in with LINE" → back to the page they came from.
2. **Create a Trip** (Trip creator). All trips → Create → name, destination, start and end dates → the Trip's look (3-letter code suggested from the destination, colour theme, sticker, with a live preview) → Money holder (defaults to self), the holder's PromptPay ID, and the Collections per person, one row per round with its amount and due date (optional, can be added later) → invite link ready.
3. **Invite and join.** The creator shares the invite into the LINE group → a Member taps it → the LIFF app opens a Trip preview → Join → the Member lands on the Trip home.

## Pre-trip

4. **Start a Collection** (Trip creator or Money holder). Amount per person and due date → the bot posts it in the group.
5. **Pay a Collection** (Member). Trip home → Pay → PromptPay QR for the holder's ID and amount → pay in the bank app → upload the Slip → the app reads the Slip's QR and checks it hasn't been used before:
   - **Readable and new:** sent to the Money holder, who checks their bank app and confirms or rejects with a reason. On confirm: marked paid, celebration plays, and the bot posts "slip confirmed".
   - **Already used:** refused, with the date it was used.
   - **QR unreadable:** retake, or send it to the Money holder anyway (flagged: reuse can't be checked).
   - The bot reminds unpaid Members before the due date.

## Trip

6. **Record a Pool expense** (any Member). Amount, title, split across all Members or chosen ones. If the recorder isn't the Money holder, it waits for the holder's approval.
7. **Record an Advance** (any Member). Same form, marked "I paid with my own money" → Money holder approves → the Pool owes that Member back through their Balance. When spending exceeds what was collected, the Trip home shows the Shortfall.

## Settling

8. **Settle up** (everyone). After the end date the Trip home switches to Settlement: a list of transfers ("you pay X to Y"), each with a PromptPay QR → the payer marks it sent → the receiver confirms → the bot posts progress.
9. **Close.** When every Balance is zero the Trip becomes Closed: celebration plays, and the Trip stays in All trips as read-only.

## Decisions

- Settlement transfers need only the receiver's confirmation, no Slip check.
- A Trip can have more than one open Collection; they are listed on the Trip home.
- Every Member can see every Member's Balance.
