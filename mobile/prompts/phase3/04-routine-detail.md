# Step 04 - Routine detail, exercise picker, config sheets, exercise details

## Goal
Opening a routine shows the real editor: rename, edit items, reorder by long press, supersets,
add exercises through the full-screen picker. This is the biggest editor in the app; take the
time to get the gestures right.

## Read first
- `client/src/pages/WorkoutDetailPage.jsx`, `client/src/components/ExercisePicker.jsx`,
  `ExerciseConfigSheet.jsx`, `SupersetConfigSheet.jsx`, `ExerciseDetailSheet.jsx`,
  `client/src/api/exercises.js`, `client/src/hooks/useExercises.js`, and all their CSS
  modules.
- Checklist 4.9, 4.10, the details-sheet item of 4.6, and in 4.1 "Routine detail slides over
  the tabs and closes back to the list".
- `KNOWN_BUGS.md` #1, #3, #4 (ported as is).
- Current RN: `app/workouts/[id].js` (placeholder), the shared `Sheet`, `ConfirmSheet`,
  `Toast` and routines API from step 03.

## Build
1. Library check first (risk R5): prove `react-native-reorderable-list` works with Gesture
   Handler 3 and Reanimated 4 on the device, with a list that mixes single rows and a block
   (a superset) that must move as one item, long press 500 ms, 8 px tolerance, auto-scroll at
   the edges. If it fails, try `react-native-sortables` (the listed fallback) and record the
   result. Do not build the page before one of them passes.
2. Shared input pieces, reusable by steps 05, 06 and 10: number steppers with min, max and
   step, the reps / RIR toggle, duration in 15 s steps, weight input in the user's unit, grip
   pills. Before sharing one piece across sheets, check that the web sheets really draw it the
   same way; where they differ, keep separate variants.
3. `src/api/exercises.js` and `useExercises`, ported from the web.
4. `ExerciseDetailSheet` per the 4.6 details item (including loading the muscle's exercises
   to fill a missing description). Step 10 reuses it.
5. Routine detail per 4.9: back link, skeleton, not found / load error, inline rename (save on
   submit or blur, cancel, max 150), counts, item rows with the exact summaries, inline editor
   with every limit and the "Saved" flash, remove, superset blocks (Dissolve, SETS for every
   member, REST 15-600), reorder with save and revert on failure ("Could not reorder").
6. The route slides in over the tabs and back returns to the list with its state, as the
   4.1 item says.
7. `ExercisePicker` per 4.10: full screen over the routine detail (no top bar or tab bar),
   search focused on open, muscle chips in the fixed order, normal mode with the config
   sheet, superset mode with the floating button and the superset config sheet, leave
   confirmation, errors and empty search.
8. Stub: "START WORKOUT" (step 05).

## Out of scope
Starting a workout (05). The Home "add to workout" sheet (10), even though it looks similar:
it is a different web component.

## Verify on the phone
- `testPro`, on a routine with at least 6 items and one superset: rename (submit, blur,
  cancel, 150 characters), every editor field at its min and max, reps / RIR toggle,
  duration item, weight in kg and in lbs (switch the unit in Profile), notes 200, save
  error with the server stopped.
- Reorder: single rows up and down, the superset block as one, a superset member cannot be
  dragged alone, auto-scroll on a long list, a revert on failure (server stopped), and a
  normal tap or scroll does not start a drag.
- Picker: search, chips, add, remove, superset of 2 and of 3, the leave dialog, Done,
  KNOWN_BUGS #1 reproduced as on the web.
- Check the saved order and values in `fitness_app_rn`, and open the same routine in the web
  client of this copy if a browser is available: both must show the same.

## Done when
All 4.9 and 4.10 items and the 4.6 details item are ticked (except the stubbed start), and
the shared input pieces are listed in the Done entry.
