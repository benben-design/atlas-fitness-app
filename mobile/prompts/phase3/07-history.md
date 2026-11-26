# Step 07 - History

## Goal
The History tab shows the last 30 sessions with stats, details and delete, and reloads
quietly every time the user swipes to it.

## Read first
- `client/src/pages/WorkoutHistory.jsx` and its CSS module.
- Checklist 4.16, and in 4.1 the `isTabActive` item (History reloads silently).
- `KNOWN_BUGS.md` #5 (ported as is).
- Current RN: `useIsTabActive` in `TabPager.js`, `src/api/progress.js` from step 05.

## Build
1. The page per 4.16: header, the four stat cards (This Week from `/api/progress/stats`, Top
   Muscle computed as the web does), skeletons, error, empty state, session cards (date
   format, duration with the +15 rule, "In progress", hidden for Log-as-Done sessions under
   60 s), muscle pills, "Show sets" / "Hide sets" table with the user's unit.
2. Delete with the native confirm (`Alert.alert`, plan section 7) and the web's text.
3. Silent reload when the tab becomes active: no skeleton flash when data is already shown.
4. The share button on finished sessions is a Phase 4 stub.

## Verify on the phone
- Sessions from steps 05 and 06 (live, quick, Log-as-Done, one unfinished): every card and
  its duration rule, set tables in kg and lbs, delete (cancel and confirm, check the
  database).
- Finish a workout, CONTINUE: History shows it without a manual refresh.
- Empty state with a throwaway user. Load error with the server stopped.
- Swipe away and back: silent reload, scroll position as on the web.

## Done when
All 4.16 items except share are ticked, and the 4.1 "History reloads silently" part is noted.
