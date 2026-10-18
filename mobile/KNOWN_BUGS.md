# Known bugs (found during the RN migration)

Existing bugs found while reading the web client and server. Per the migration rules they are
**not fixed**. The RN port reproduces the web behavior unless Ben decides otherwise. Found in
Phase 0 (2026-10-17) by reading the code. #2 was also checked with an isolated test.

| # | File | Symptom | Also in web? | Confidence |
|---|---|---|---|---|
| 1 | `client/src/pages/WorkoutDetailPage.jsx:568` | Creating a superset from the exercise picker with any weight entered throws `ReferenceError: weightUnit is not defined`. `weightUnit` only exists inside `SortableItemRow` (line 212), not in `WorkoutDetailPage`. The superset group is already created and members before the failing one are added, and the picker stays on "Adding..." | Yes | High (code) |
| 2 | `server/index.js:50` + `server/routes/coach.js:126-178` | The coach reply is not streamed token by token. The global `compression()` middleware compresses `text/event-stream` (installed `compressible` returns true), the route sends `Cache-Control: no-cache` (not `no-transform`) and never calls `res.flush()`. In an isolated test with the same middleware and headers, a browser-like `Accept-Encoding` received the whole 6-token stream as **one chunk at the end (1878 ms)**, while `identity` received 7 chunks 300 ms apart. Affects the web, the Capacitor app and the future RN app (`expo/fetch` sends `Accept-Encoding: zstd, br, gzip` unless the caller sets the header). **Confirmed end to end on 2026-10-18** against the real `/api/coach/chat` on the local server (`testPro`, real Anthropic call): with `Accept-Encoding: gzip, deflate, br` the server answered `br`, and the headers and the whole 32-token reply arrived as **one chunk after 3044 ms**; with `identity`, the headers arrived at 1242 ms and the reply in **32 chunks from 1243 to 2718 ms** (largest gap 275 ms) | Yes | High (verified end to end) |
| 3 | `client/src/pages/WorkoutDetailPage.jsx:662-664` | "START WORKOUT" from the routine detail passes `{ id, name, items }` without `superset_groups`, so `ActiveWorkoutPage` uses the default 60 s superset rest instead of the configured rest. Starting from the My Workouts card passes the full routine and is correct | Yes | High (code) |
| 4 | `client/src/pages/MyWorkoutsPage.jsx:289-294`, `client/src/pages/WorkoutDetailPage.jsx:662`, `client/src/pages/HomePage.jsx:214-216` | Workouts started from the My Workouts "Start" button or the routine detail "START WORKOUT" never save `atlas_active_routine`. After "Save & Continue Later", Home's resume sheet shows "WORKOUT", and CONTINUE opens "No workout selected", so the session cannot be resumed from the UI (it stays unfinished). Only the Start Workout sheet saves the routine | Yes | High (code trace) |
| 5 | `client/src/pages/WorkoutHistory.jsx:317-324` | Sharing a Log-as-Done session from History shows a 15 minute duration. The code adds `15 * 60` before the `>= 60` check that is meant to hide the duration for instant logs (the comment says it should be hidden). The History list itself hides it correctly | Yes | High (code) |
| 6 | `client/src/pages/ProgressPage.jsx:401-414` | After saving a target weight, the local state stores the displayed value (lbs for lbs users) as `target_weight_kg`, so an lbs user sees the target converted twice (for example 225 lbs shown as 496 lbs) until the page reloads. The server value is correct | Yes | High (code) |
| 7 | `client/src/pages/ProgressPage.jsx:148`, `client/src/components/StreakShareCard.jsx` (`buildWeeks`) | Heatmap day keys use `toISOString()` on local-midnight dates (UTC), while the frequency chart uses local date keys. For users east of UTC (Israel), each heatmap cell probably shows the previous day's count. Not visually confirmed | Yes | Medium (suspected) |
| 8 | `client/src/components/LogAsDoneSheet.jsx:420-475` | Set requests are not checked (`res.ok` is ignored), so failed sets are still shown as logged. A failure halfway leaves an unfinished session with some sets on the server, and "LOG WORKOUT" again creates a second session | Yes | High (code) |
| 9 | `client/src/components/AddToWorkoutSheet.jsx:108-139` | `handleConfirmAdd` has no try/catch. A network error leaves the button spinner on and the sheet unusable until it is closed | Yes | High (code) |
| 10 | `client/src/components/StartWorkoutSheet.jsx:51-66` | When loading the chosen routine returns `success: false`, `starting` is never reset, so every routine row stays disabled until the sheet is closed | Yes | High (code) |

## Notes (not bugs)

- `.claude/rules/android-device-test.md` (Plan B) says the coach request uses `VITE_API_URL`
  directly. It now goes through `authFetch` (`CoachPage.jsx:326`), so that snippet is stale.
- `@mui/material` and `@emotion/*` are dependencies of `client/` but are never imported.
- `client/src/components/ProfileSheet.jsx` is not imported anywhere.
- `atlas_last_workout_at` is written by `useWorkout.finishSession` but never read.
