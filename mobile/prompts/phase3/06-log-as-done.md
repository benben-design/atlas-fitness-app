# Step 06 - Log as done

## Goal
From the My Workouts menu, the user can log a whole routine as done, as planned or after
editing, and sees the same summary as after a live workout.

## Read first
- `client/src/components/LogAsDoneSheet.jsx` and its CSS module, and how `MyWorkoutsPage.jsx`
  opens it and shows the summary.
- Checklist 4.12, and the "Log as done" line of 4.8.
- `KNOWN_BUGS.md` #8 (ported as is: set errors are not checked).
- Current RN: the shared `Sheet`, the input pieces from step 04, `WorkoutSummaryOverlay` and
  `useWorkout` from step 05.

## Build
1. The sheet per 4.12: confirm step (tag, title, question, "AS PLANNED" / "REVIEW & EDIT"),
   review step with back, exercise cards, skip / include, SETS, REPS or SECS and weight,
   per-set rows ("Custom sets - tap to edit", "Reset - same for all sets"), superset blocks
   with ROUNDS and display-only REST.
2. "LOG WORKOUT" / "LOGGING...": create a session, post every set in the web's order, finish
   the session, then the summary overlay. Copy the web's logic for building the sets as is.
3. Failure: the web's message and back to review.
4. Summary CONTINUE goes to the History tab, as in step 05.
5. Remove the "Log as done" stub in My Workouts.

## Verify on the phone
- "AS PLANNED" on a routine with a duration exercise and a superset; check every set in
  `fitness_app_rn` against what the web would post (order, reps, seconds, weight in kg).
- "REVIEW & EDIT": skip one exercise, change sets, custom per-set values, reset, weight in
  lbs.
- Failure with the server stopped before LOG WORKOUT.
- KNOWN_BUGS #8: do not try to reproduce a half-failed log; note it as ported.
- Android back on both steps of the sheet.

## Done when
All 4.12 items are ticked and the stub is gone.
