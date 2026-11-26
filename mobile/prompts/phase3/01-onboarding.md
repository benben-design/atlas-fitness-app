# Step 01 - Onboarding

## Goal
A new user who signs up goes through the full onboarding on the phone, exactly as on the web,
and lands on My Workouts (built plan) or Home (start empty).

## Read first
- `client/src/pages/OnboardingPage.jsx` and its CSS module, `client/src/lib/units.js`,
  `client/src/hooks/useAuth.jsx` (how the cached user is updated after save).
- Checklist 4.3, and 4.1 (the guard "onboarded user opening onboarding -> My Workouts").
- `MIGRATION_PROGRESS.md` > Next: the onboarding design note and the `?tab=` design note.
- Current RN: `app/_layout.js` (guards), `app/onboarding.js` (placeholder),
  `src/screens/AppShell.js` (tab param), `src/hooks/useAuth.js`.

## Build
1. Copy `client/src/lib/units.js` to `src/lib/units.js` unchanged (header comment only).
2. Copy the onboarding data (goals, experience, equipment, genders, avatar colors, plan
   configs, progress steps) unchanged into its own module, so Profile can import the shared
   lists.
3. Build the shared profile fields as reusable components, because step 02 reuses them:
   avatar color picker, gender pills (tap again clears), date of birth field (native date
   picker, max today), body weight with kg/lbs toggle and conversion, height in cm or ft + in
   with conversion. Match the onboarding look; step 02 adapts them only if Profile looks
   different on the web.
4. The onboarding screen with all steps in 4.3: progress bar, welcome, birthday (empty
   message, the under-14 dialog with both choices, background save that never logs out),
   goal / experience / equipment cards with the 200 ms flash, profile step (Continue saves
   and updates the cached user, Skip for now), generate step with the program card.
5. Finishing:
   - "Build it" ends on the My Workouts tab after about 1.6 s, with a flag that My Workouts
     will read to show the "Before your first workout" banner. The banner itself is step 03:
     pass the flag and register a stub.
   - "I'll start empty" ends on Home after about 0.5 s.
   - Expo Router's guard reacts when onboarding is marked complete. Make sure the user ends on
     the right tab and never sees Home flash first on the "Build it" path.
6. Tab request: replace the current `?tab=` effect in `AppShell.js` with a request that
   selects the tab every time it is asked, even if the same value was asked before (design
   note). Steps 05-07 reuse it for "Continue -> History".
7. Android back keeps minimizing the app on onboarding (already in place, keep it).

## Out of scope
The My Workouts banner and page (step 03). Profile (step 02).

## Verify on the phone
- Create a throwaway user through sign up in the app. Walk both endings ("Build it" with a
  goal/experience combination, then a second throwaway user with "I'll start empty").
- Birthday: empty, under 14 with both dialog choices, a normal date. Profile step: every
  field, both unit toggles both ways, field errors, Skip. Failure on the generate step (stop
  the server).
- The onboarded user opening `atlas-dev://onboarding` goes to My Workouts.
- Check in the database that the profile values and the generated routines match what the
  web would save for the same input (read-only query on `fitness_app_rn`).
- Delete the throwaway users at the end.

## Done when
All 4.3 items and the remaining 4.1 guard item are ticked, the tab request works for the same
tab twice in a row, and the banner stub is listed.
