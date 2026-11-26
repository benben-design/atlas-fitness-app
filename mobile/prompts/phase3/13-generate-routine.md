# Step 13 - Generate routine

## Goal
A PRO user can generate a routine with AI from My Workouts (opens the new routine) and from
Coach (adds the notice to the chat).

## Read first
- `client/src/components/GenerateRoutineSheet.jsx` and its CSS module, and how
  `MyWorkoutsPage.jsx` and `CoachPage.jsx` open it and handle the result.
- Checklist 4.11, the "AI Generate" line of 4.8 and the last line of 4.18.
- Current RN: the shared `Sheet`, `PaywallSheet`, the two stubs from steps 03 and 12.

## Build
1. The sheet per 4.11: title and subtitle, chips with the defaults (4 days, 60 minutes),
   "GENERATE WITH AI" with the loading text, controls and closing disabled while it runs.
2. Results: 403 `PRO_REQUIRED` closes the sheet and opens the paywall; success from My
   Workouts opens the new routine; success from Coach adds the web's notice to the chat;
   other errors show the web's text.
3. Remove both stubs. After this step the only open stubs are Phase 4 ones.

## Anthropic usage
At most 3 generate calls. Report the count.

## Verify on the phone
- From My Workouts with `testPro`: generate, the routine opens and looks right in the
  routine detail and the database.
- From Coach: generate, the notice appears, the routine is in My Workouts.
- Drag and back are blocked while generating, and work again after.
- `testFree`: both entry points open the paywall; a forced 403 path if it can be reached
  without database changes.

## Done when
All 4.11 items are ticked and the Open stubs table has only Phase 4 entries.
