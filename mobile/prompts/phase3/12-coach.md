# Step 12 - Coach chat

## Goal
The Coach tab works like the web: streamed replies token by token, conversation history,
ratings and feedback, the monthly limit, and every PRO gate.

## Read first
- `client/src/pages/CoachPage.jsx` and its CSS module.
- Checklist 4.18, and in 4.1 the `isTabActive` item (input bar only while Coach is active).
- `MIGRATION_PROGRESS.md`: Phase 1 step 3 and step 4 (`expo/fetch` streaming, the coach
  spike, commit `e2063a4` with the streaming fix), and the design note that every visit
  starts a fresh chat (the remount from step 02).
- Plan section 7: `react-native-marked`, `react-native-keyboard-controller`, netinfo.
- Current RN: `apiFetch`, `PaywallSheet` from step 11, the spike in commit history
  (`app/spike-coach.js`, read with `git show`).

## Build
1. Library check first: `react-native-marked` renders the coach's markdown (headings, lists,
   bold, code) with the web's look, and re-rendering on every token of a long reply stays
   smooth. If not, render plain text while streaming and markdown at the end, and record it
   as a deviation.
2. Streaming through `apiFetch` with the web's parsing (`data:` lines, `{ text }`, `[DONE]`),
   reading `X-Conversation-Id` and `X-Monthly-Message-Count`, typing dots before the first
   token, auto-scroll on every update, then loading the saved message id for rating.
3. The page per 4.18: header with all buttons and the PRO badge rule ("PRO" while purchases
   are unavailable), fresh chat on every visit, history panel with relative times and delete,
   monthly warning at 135-149, empty state with the 4 chips, bubbles (user plain, coach
   markdown).
4. Errors: non-PRO send opens the paywall "AI Coach"; 403 removes the placeholder and opens
   the paywall; 429 shows the limit text with the reset date; others show the web's message.
5. Ratings and feedback per 4.18, optimistic with revert, the offline message (netinfo), the
   harmful report.
6. Input bar above the keyboard, only while the Coach tab is active, disabled while
   streaming, keyboard send key sends; the permanent disclosure under it.
7. "Generate Routine": non-PRO opens the paywall "AI Workout Generator"; PRO is a stub until
   step 13.

## Anthropic usage
At most 10 coach messages this step (`testPro` monthly count is in the database; report the
before and after). Test 429 and the warning by reading the server logic and, only if Ben
agrees, by setting the count on `testPro` in `fitness_app_rn` and restoring it.

## Verify on the phone
- Stream: tokens appear progressively (log first and last token times like the spike), long
  reply with markdown, auto-scroll, keyboard open during the stream.
- History: load an old conversation with ratings, delete one, new chat, clear chat.
- Ratings: up, down with feedback, report harmful, offline (airplane mode) message.
- `testFree`: every PRO entry point opens the paywall with the right title.
- Swipe away from Coach while a reply streams and back: same behavior as the web.
- Open Profile and return: a fresh chat starts.

## Done when
All 4.18 items are ticked except the generate path (step 13), with the Anthropic call count
in the Done entry.
