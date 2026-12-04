# Build order

Agreed 4 Dec 2026. Jira holds the source of truth: `Blocks` links between tickets, and an ordered list in a comment on each stage epic (SUC-1 to SUC-4). This page explains why the order is what it is.

`∥` = can run in parallel inside the wave. A wave starts when the tickets it needs from earlier waves are Done. A ticket is unblocked when every "is blocked by" issue is Done.

## Stage 1: Collecting (SUC-1, due 25 Dec 2026)

| Wave | Ticket | Why here |
|---|---|---|
| W1 | **SUC-5** Project foundation | Needs nothing. Unblocks everything. Only its Appwrite check waits on the server API key. |
| W1 ∥ | **SUC-35** Design fixes before Slip checking | Design only. Adds the Slip reject-reason sheet and removes S14 text that contradicts ADR 0001. Blocks SUC-13. |
| W1 ∥ | **SUC-36** Bot reply design | Design only. Blocks SUC-17 and SUC-18. |
| W2 | **SUC-7** Sign in with LINE | Needs SUC-5. Blocks SUC-8. Highest technical risk (LINE through Appwrite OIDC). |
| W2 ∥ | **SUC-34** Design system in code | Needs SUC-5. Blocks SUC-8 and every screen after it. |
| W3 | **SUC-8** Create a Trip | Needs SUC-7, SUC-34. Blocks SUC-9. The Collection rounds in step 3 belong to SUC-10. |
| W4 | **SUC-9** Members and invite | Needs SUC-8. Blocks SUC-10, SUC-16, SUC-38. |
| W5 | **SUC-10** Collections | Needs SUC-9. Blocks SUC-11, SUC-12, SUC-14, SUC-37. A Collection can start after this. |
| W5 ∥ | **SUC-16** Bot webhook, group link | Needs SUC-9. Blocks SUC-13, SUC-17, SUC-18, SUC-37. |
| W6 | **SUC-11** PromptPay QR | Needs SUC-10. Blocks SUC-27. |
| W6 ∥ | **SUC-12** Send a Slip | Needs SUC-10. Blocks SUC-13, SUC-17. |
| W6 ∥ | **SUC-14** Pool log, change history | Needs SUC-10. Blocks SUC-13, SUC-15, SUC-18, SUC-20. |
| W6 ∥ | **SUC-37** Payment reminders | Needs SUC-10 and SUC-16. Pushes within the free 300 a month, at most 2 per Collection (decided 4 Dec 2026). |
| W7 | **SUC-13** Slip checking in the app | Needs SUC-12, SUC-14, SUC-16, SUC-35. Blocks SUC-17, SUC-22. |
| W7 ∥ | **SUC-15** Trip home | Needs SUC-14. Blocks SUC-25. |
| W7 ∥ | **SUC-18** Bot "pool" card | Needs SUC-14, SUC-16, SUC-36. Blocks SUC-25. |
| W8 | **SUC-17** Bot accepts Slips | Needs SUC-12, SUC-13, SUC-16, SUC-36. |
| W8 ∥ | **SUC-45** Celebration cards | Needs SUC-10, SUC-13, SUC-16. The second kind of push (decided 5 Dec 2026): at most one per Collection, one "all paid" per Trip. |

**Minimum for 25 Dec:** W1 to W5 plus SUC-11, with payments recorded by hand (SUC-10) until SUC-13 lands.
**Critical path:** SUC-5 → 7 → 8 → 9 → 10 → 12 → 13.

## Stage 2: Spending (SUC-2)

| Wave | Ticket | Why here |
|---|---|---|
| W9 | **SUC-20** Pool expenses | Needs SUC-14. Blocks SUC-22, SUC-24, SUC-25. To be amended: any Member records, the Money holder approves. |
| W10 | **SUC-22** Advances | Needs SUC-20, SUC-13 (Approvals queue). Blocks SUC-27. |
| W10 ∥ | **SUC-24** Balance | Needs SUC-20. Blocks SUC-27. |
| W10 ∥ | **SUC-25** Spending charts | Needs SUC-20, SUC-15, SUC-18. Not designed yet. |

## Stage 3: Finishing (SUC-3)

| Wave | Ticket | Why here |
|---|---|---|
| W11 | **SUC-38** Members' own PromptPay number | Needs SUC-9; can run any time after it. Blocks SUC-27. |
| W12 | **SUC-27** Settlement | Needs SUC-11, SUC-22, SUC-24, SUC-38. Blocks SUC-28. |
| W13 | **SUC-28** Close a Trip | Needs SUC-27. Blocks SUC-29, SUC-30. |

## Stage 4: Afterwards (SUC-4)

- **SUC-32** Register the bot through a LINE agency partner: owner, by date, in January 2027 (before 1 Feb).
- **W14:** SUC-29 Claude connection ∥ SUC-30 English. Both need SUC-28.
- **SUC-31** stays in triage until the first trip is over.

## Parked

Out of v1 or Later per `v1-scope.md`; left open, not in the order: SUC-19 Itinerary, SUC-21 Receipts, SUC-23 Side expenses, SUC-26 Left member.

## Open decisions for the owner

- **Decided 4 Dec 2026 (was before W5):** reminders are push messages into the group, within the free 300 a month. One push to a 20-person group counts as 20, so SUC-37 sends at most 2 per Collection. SUC-16 owns the send function and quota counter. Status cards stay replies.
- **Decided 5 Dec 2026 (changes the 4 Dec rule that only reminders push):** the celebration cards (SUC-45) are the second kind of push. When a confirmation makes a Collection fully paid, the bot pushes card A to the linked group; when it makes every Collection fully paid, only the bigger card C. At most one per Collection and one "all paid" per Trip, through the same send function and quota counter. Without a linked group or past the quota nothing is pushed, and the person who confirmed gets "แชร์ในกลุ่ม" (shareTargetPicker) instead. A 10-person Trip with 2 Collections uses about 20 of the 300 for these.
- **Decided 4 Dec 2026:** Collection started (C2), Settlement started (C6) and Settlement progress (C7) are share cards. The app offers "แชร์ในกลุ่ม" through LIFF shareTargetPicker, so a person sends them and no bot quota is used. "Needs your approval" (C5) is not pushed: the Money holder sees an approvals badge in the app, and the bot's status reply to the Money holder shows "N รออนุมัติ".
- **Decided 4 Dec 2026:** group privacy. The group chat may show who has paid for a Collection. Balance amounts are never shown in the group: a balance request there gets a short line and an open-in-app button. Figures appear only in the app or a 1:1 chat.
- **Decided 4 Dec 2026:** a Slip amount that differs from what is owed. The Money holder confirms the amount received. Less than owed means part paid, with the remainder still owed. More than owed means the actual amount is recorded and the excess counts toward that Member's Balance. It stays there (it does not reduce their next Collection) and Settlement clears it like any other Balance.
- **Before W9:** the first Trip's start and end dates, which set the Stage 2 and 3 deadlines.
- **Before W12:** the payer's "mark as sent" step, automatic or manual Close, and whether v1 can delete a Trip.
