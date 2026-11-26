# Phase 3 prompts

Phase 3 ports every screen of the web client to the React Native app in `mobile/`. Phases 0-2
are done (see `MIGRATION_PROGRESS.md`). These prompts were written on 2026-11-26 from the plan,
the progress file, the web client and the current RN code.

## How to run a step

1. Open a fresh Claude Code session in this copy (`Fitness-app - Copy`).
2. Paste one line, for example:
   `Read mobile/prompts/phase3/00-common.md and mobile/prompts/phase3/03-my-workouts.md, then do step 03.`
3. Each step ends with a stop and a report in Hebrew. Review it, test on the phone, then run
   the next step in a new session.

One step per session. Do not chain two steps in one session: the context gets long and the
device checks get skipped.

## Order

| Step | File | Screen / feature | Plan order (section 10) |
|---|---|---|---|
| 01 | `01-onboarding.md` | Onboarding | 1 |
| 02 | `02-profile.md` | Profile, sign out, delete account | 2 |
| 03 | `03-my-workouts.md` | My Workouts + shared Sheet, ConfirmSheet, Toast | 3 |
| 04 | `04-routine-detail.md` | Routine detail, exercise picker, config sheets, details sheet | 4 |
| 05 | `05-active-workout.md` | Active workout, quick log picker, summary overlay | 5 |
| 06 | `06-log-as-done.md` | Log as done | 10 (moved up) |
| 07 | `07-history.md` | History | 6 |
| 08 | `08-progress.md` | Progress | 7 |
| 09 | `09-muscle-model.md` | 3D muscle model (full interaction) | 8, first half |
| 10 | `10-home.md` | Home, exercise panel, add to workout, start workout sheet, mini preview | 8, second half |
| 11 | `11-paywall.md` | Paywall UI and PRO gates | 11 (moved up) |
| 12 | `12-coach.md` | Coach chat | 9, first half |
| 13 | `13-generate-routine.md` | Generate routine sheet | 9, second half |
| 14 | `14-phase3-close.md` | Full parity sweep, report, stop for Phase 4 approval | - |

Changes from the approved order in `MIGRATION_PLAN.md` section 10, and why:
- **Log as done moved to 06.** It lives in the My Workouts menu and ends on the summary
  overlay built in step 05. Building it right after 05 removes a stub that would otherwise
  live for five steps.
- **Paywall moved to 11, before Coach and Generate.** Both gate on it. Building it first means
  steps 12 and 13 wire the real paywall instead of stubs.
- **Home and Coach are split in two.** Each half is a full session of work on its own (the 3D
  interaction alone is a large task), and a session that does both would not finish its
  device checks.

## Who builds what (shared pieces)

A piece is built once, by the first step that needs it, and reused after that. A later step
does not rebuild it; it extends it if needed.

| Piece | Built in | Reused in |
|---|---|---|
| `src/lib/units.js` (copied from the web) | 01 | 02, 03-13 |
| Profile fields: avatar colors, gender pills, date of birth, body weight with kg/lbs, height cm or ft+in | 01 | 02 |
| Tab request (open a given tab every time it is asked, even the same tab twice) | 01 | 05, 06, 07 |
| Remount the tab pages on return from a pushed full-screen screen | 02 | 05, 12 |
| `Sheet` (bottom sheet with drag to dismiss), `ConfirmSheet`, `Toast` | 03 | every later step |
| `src/api/routines.js`, `useRoutines` | 03 | 04, 05, 06, 10, 13 |
| Number steppers, weight input in the user's unit, grip pills, RIR toggle | 04 | 05, 06, 10 |
| `src/api/exercises.js`, `useExercises` | 04 | 05, 10 |
| `ExerciseDetailSheet` | 04 | 10 |
| `ExercisePicker` (full screen, swipe off) | 04 | - |
| `useWorkout` and the active-session storage keys | 05 | 06, 10 |
| `WorkoutSummaryOverlay` | 05 | 06 |
| `src/api/progress.js` | 05 (stats, strength) | 07, 08 |
| `MuscleModel` | 09 | 10 |
| `PaywallSheet` | 11 | 12, 13 |
| `GenerateRoutineSheet` | 13 | - |

## Stubs

When a screen has an entry point whose feature comes in a later step, the button is built and
looks exactly like the web, but its action goes to one shared stub helper that only logs.
Every open stub is listed in `MIGRATION_PROGRESS.md` > Open stubs, with the step that removes
it. Step 14 checks that only Phase 4 stubs are left.

Expected stubs:

| Entry point | Added in | Removed in |
|---|---|---|
| Onboarding "Build it" banner on My Workouts | 01 | 03 |
| My Workouts "Start" and routine detail "START WORKOUT" | 03, 04 | 05 |
| My Workouts menu "Log as done" | 03 | 06 |
| My Workouts "AI Generate" | 03 | 11 (non-PRO) and 13 (PRO) |
| Coach "Generate Routine" | 12 | 13 |
| Summary overlay and History "SHARE WORKOUT" | 05, 07 | Phase 4 |
| Paywall purchase and restore (RevenueCat) | 11 | Phase 4 |

## Decisions Ben may be asked for during Phase 3

These are behavior changes, so the prompts keep web parity and only raise them:
- Rest timers stop while the screen is locked (risk R9). Step 05 asks.
- Two 3D views at once on Home (the model and the panel's mini preview). Step 10 measures and
  asks only if the cost is too high.
- Offline launch signs the user out (open question from Phase 2). Step 14 asks.
