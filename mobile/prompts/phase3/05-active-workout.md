# Step 05 - Active workout, quick log picker, workout summary

## Goal
The user can start a workout from My Workouts or from a routine, log sets with rest timers,
run supersets and quick workouts, leave and come back, finish, and see the summary. This is
the most used screen in the app: it must be solid under app restarts and bad network.

## Read first
- `client/src/pages/ActiveWorkoutPage.jsx`, `client/src/hooks/useWorkout.js`,
  `client/src/components/QuickLogPicker.jsx`, `client/src/components/WorkoutSummaryOverlay.jsx`,
  `client/src/api/progress.js`, and their CSS modules. Also how `MyWorkoutsPage.jsx` and
  `WorkoutDetailPage.jsx` start a workout.
- Checklist 4.13, 4.14 (except the share sheet itself), the active-workout case of the 4.1
  Android back item.
- Plan section 3 > Persistence (same storage keys and shapes), risk R9, question Q10 (+15
  minutes stays).
- `KNOWN_BUGS.md` #3, #4 (ported as is).
- Current RN: `app/workout-active.js`, `src/lib/storage.js` (memory copy of AsyncStorage),
  the tab request from step 01, the remount mechanism from step 02.

## Build
1. `useWorkout`, ported from the web with the same storage keys (`atlas_active_session`,
   `atlas_active_routine`, `atlas_workout_meta`, `atlas_last_workout_at`) and JSON shapes,
   through `src/lib/storage.js`. A session in progress survives a force-stop and a phone
   restart.
2. `src/api/progress.js` with the calls the summary needs (stats, strength for PRs); steps 07
   and 08 extend it.
3. Active workout screen per 4.13: header with EXIT, name, elapsed timer and FINISH (with its
   disabled rules), "No workout selected", exercise blocks (collapsed and open), logged sets
   with delete, REST banner with SKIP, inputs with the web's prefill rules, set dots, "LOG
   SET n", "NEXT EXERCISE ->", the "N sets logged" footer.
4. PRO weight suggestion pill for `is_pro_effective` users (`GET /api/coach/suggestions`), tap
   fills, x dismisses.
5. Supersets: labels A/B/..., rounds and dots, the active member rule (first with the fewest
   sets), checks per round, group rest after the last member.
6. Quick workout: "ADD EXERCISE" opens the quick log picker (search, chips, flash on add, no
   duplicates), new item 3x10 with 60 s rest, opened.
7. Exit sheet (uses the shared `Sheet`): texts with the set count, "Save & Continue Later"
   stores the pause info and goes Home, "Discard Workout" deletes the session and goes to My
   Workouts, "Keep Going". Timers pause while it is open, and time away does not count.
8. Rest timers: keep the web's 1 s JS ticks (parity, R9). Do not change this without Ben.
9. FINISH: finishes the session, shows `WorkoutSummaryOverlay` per 4.14 (duration with +15
   minutes, sets, volume in the user's unit with thousands separators, exercises, PRs with
   the >= rule, streak line), X and CONTINUE go to the History tab through the tab request.
   "SHARE WORKOUT" is a Phase 4 stub. Step 06 reuses the overlay.
10. Remount the tab pages on return from the active workout (step 02 mechanism).
11. Remove the stubs: My Workouts "Start" and routine detail "START WORKOUT", with the web's
    exact behavior (including KNOWN_BUGS #3 and #4).
12. The workout screen keeps the screen on only if the web does; do not add behavior.

## Out of scope
The Home "Continue workout" card and the start-workout sheet (step 10). The share sheet
(Phase 4). History content (step 07): after CONTINUE the History tab can still be the
placeholder.

## Verify on the phone
- From a routine with 3 exercises and a superset: log sets, rest timers and SKIP, delete a
  set, next exercise, the superset round flow to the end, FINISH, summary values checked by
  hand against the logged sets and the database.
- Quick workout from an empty start (use a deep link or the My Workouts start of a routine
  with 0 items as the web allows): add exercises, no duplicates, log, finish.
- Exit sheet: each of the three choices. "Save & Continue Later", wait 2 minutes, reopen the
  active workout with `atlas-dev://workout-active`: elapsed time excludes the time away.
- Force-stop during a workout, relaunch, reopen it: sets and timer intact.
- Server stopped: logging a set shows the error text and nothing is lost when the server is
  back.
- `testFree` (create it per 00-common if needed): no suggestion pill. `testPro`: suggestions
  load.
- Android back on the active workout minimizes the app, as in Phase 2.

## Ask Ben in the report
Rest timers stop while the screen is locked (R9), because they are 1 s JS ticks. The fix
would be timers based on stored timestamps. Explain the trade-off in two sentences and ask if
he wants it as a separate task after Phase 3.

## Done when
All 4.13 items and 4.14 except share are ticked, and the start stubs are gone.
