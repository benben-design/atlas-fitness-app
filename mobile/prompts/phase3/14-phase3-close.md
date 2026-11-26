# Step 14 - Close Phase 3

## Goal
Prove the app is at full parity with the web for everything outside Phase 4, write the Phase
3 report, and stop for Ben's approval to start Phase 4.

## Read first
`MIGRATION_PLAN.md` section 4 (all of it), `MIGRATION_PROGRESS.md` (all Phase 3 Done
entries and the Open stubs table), `KNOWN_BUGS.md`, this folder's README.

## Do
1. Parity sweep: every unticked item in sections 4.1-4.20. Each one is either ticked after a
   check on the phone, or marked Phase 4 with a reason. Nothing stays open without a label.
2. End-to-end run on the phone, as a new user and in one sitting: sign up, onboarding (Build
   it), banner, open a routine and edit it, start it, log with a superset and a rest, Save &
   Continue Later, resume from Home, finish, summary, History, Progress, Home panel and add
   to workout, start from the sheet, Log as done, Coach message and rating, generate, paywall
   as `testFree`, Profile edit, sign out, sign in, delete account. Log any failure as a bug
   with steps.
3. Stability: force-stop during a workout and during a coach stream; server down for 30
   seconds while using each tab; 20 fast tab switches; leave the app in the background for
   10 minutes and return. No crash, no lost data, no stuck spinner beyond the known bugs.
4. Performance snapshot on the dev build: cold start to Home, Home FPS with the model, memory
   after the full run. Compare with the Phase 1 and step 09 numbers.
5. Cleanup: no placeholder pages left, no stray spike files, no stub except Phase 4,
   `expo-doctor` clean, Metro export clean, no em or en dashes, no debug logs except the stub
   helper.
6. Report: add section 10a "Phase 3 results" to `MIGRATION_PLAN.md` (what was ported, library
   choices, deviations with reasons, known bugs added, performance numbers, Phase 4 list).

## Questions for Ben in the report (each with a recommendation)
- Offline launch signs the user out (open since Phase 2): keep, or keep the session and show
  an offline state.
- Rest timers while the screen is locked (R9), if he has not decided in step 05.
- Which of `KNOWN_BUGS.md` to fix now in both the web and the RN app before launch.
- Porting the server commits `b0fa581` and `e2063a4` to the original repo (needed before
  Phase 5).

## Done when
Every section 4 item is ticked or labeled Phase 4, the report is written and committed, and
Ben has the questions. Stop and wait for approval of Phase 4.
