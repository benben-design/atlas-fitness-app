# Phase 3 - rules for every step

Read this file before the step file. Where a step file and this file disagree, the step file
wins for that step only.

## 1. Session start

1. Follow `.claude/rules/rn-migration.md` and the session start checklist in
   `mobile/MIGRATION_PROGRESS.md` (ports, phone, `adb reverse`, server, Metro).
2. Confirm you are on the newest `DD-MM-YYYY_native-N` branch and the working tree is clean,
   apart from `mobile/prompts/` if it is not tracked yet (commit that folder on its own
   first, message `RN migration: Phase 3 prompts`).
3. Confirm the previous step is committed and that "Next" in `MIGRATION_PROGRESS.md` names
   this step. If not, stop and tell Ben what you found. Do not guess.
4. Read `mobile/prompts/phase3/README.md` (order, shared pieces, stubs).

## 2. What the spec is

- The parity checklist section named in the step (`MIGRATION_PLAN.md` section 4) lists the
  behavior to reproduce.
- The web files named in the step are the source of truth. Read them fully before writing
  anything, including their CSS modules (the phone styles: rules at 600px width and below
  win over the desktop ones).
- When the checklist and the web code disagree, the code wins. Write the disagreement in the
  step's Done entry.
- The Phase 3 design notes in `MIGRATION_PROGRESS.md` > Next apply to the step they mention.

## 3. Port, do not redesign

- Same texts (letter for letter, including capitals and punctuation), numbers, limits,
  defaults, order, colors, sizes, timings and animation curves. Hover effects are dropped;
  `:active` styles become pressed styles.
- Business logic is copied as close to line for line as the platform allows, into
  `src/lib/` or `src/hooks/`, with a header comment naming the web file it came from (as
  Phase 2 did).
- Items marked *(bug)* in the checklist are ported as they are. A new bug you find in the web
  code goes into `KNOWN_BUGS.md` with file and line, and is not fixed unless it blocks the
  step.
- Any intended difference from the web (platform limit, better native behavior) needs a
  reason. Small and invisible ones: do them and list them in the Done entry. Anything the
  user would notice: stop and ask Ben first.

## 4. Code structure

- Follow the conventions Phase 2 set in `src/` (look at `AuthScreen.js`, `Navbar.js`,
  `AppShell.js`, `apiClient.js`): styles live in the same file with `StyleSheet.create`,
  values come from `src/theme`, fonts by `fontFamily` per weight (never `fontWeight`),
  letter spacing in px.
- Routes stay in `app/`. Tab pages and full screens go in `src/screens/`, reusable pieces in
  `src/components/`, one API module per resource in `src/api/`, every call through `apiFetch`
  (public exercise calls included, as in the plan).
- New color literals go into `src/theme/colors.js` with a name, not inline.
- When a tab page replaces its placeholder in `AppShell.js`, delete that placeholder. Delete
  `Placeholder.js` when the last one is gone.
- Lists that can grow use `FlatList` or `FlashList`-style virtualization only if the web list
  can grow past about 50 rows; otherwise a `ScrollView` is fine.

## 5. Dependencies

- Install only through `npx expo install`, and only libraries from `MIGRATION_PLAN.md`
  section 7 (with their listed fallbacks). Anything else: ask Ben.
- Before building a screen on a new library, prove it works on the device with Gesture
  Handler 3 / Reanimated 4 / SDK 58 in a short check (risk R5). If it fails, use the listed
  fallback and record why.
- A new native dependency needs `expo prebuild` and a new debug APK (5-7 minutes). Tell Ben
  before you start the build, then install on Atlas Dev only.
- Record every added package and version in the Done entry.

## 6. Stubs

- When the screen has an entry point for a feature from a later step, build the button
  exactly as on the web and route its action to one shared stub helper (create it the first
  time: it only logs `[stub] <feature> - <step>` in development and does nothing else).
- Never fake a success, never show a "coming soon" the web does not show.
- Keep the table `MIGRATION_PROGRESS.md` > Open stubs current (create it under Status the
  first time): add the stubs you create, remove the ones you replace. The expected list is in
  the README.

## 7. Data and accounts

- Only the local server and `fitness_app_rn`. Never Neon, never the production API.
- Users: `testPro` (PRO through `comp_pro_expires_at`) exists. If a step needs a non-PRO user
  and `testFree` does not exist yet, create it through the register API. Keep its password
  only in `mobile/.env.local` under a key without the `EXPO_PUBLIC_` prefix, and record the
  user in the progress file.
- Throwaway users for flows like onboarding: create through the API, delete through
  `DELETE /api/auth/account` at the end, and check the `users` count is back where it was.
- No direct database writes unless the step says so. Seed test data through the app or the
  API.
- Coach and generate calls cost Anthropic usage. Keep to what the step allows and report the
  count.

## 8. Checks before the phone

- The Android bundle compiles (Metro export), no red box, no warnings in the JS log.
- `expo-doctor` still passes if packages changed.
- No em or en dash anywhere in the files you touched.

## 9. Device verification

- Use `mobile/scripts/device/dev.sh` (`shot`, `tap`, `swipe`, `text`, `jslog`, `strips`...).
  Every capture and input must pass its Atlas Dev foreground check. Never touch the
  Capacitor Atlas app.
- Walk every item of the step's checklist section on the phone: the happy path, every empty,
  loading and error state (stop the server to get the network errors, then start it again
  with `npm run dev:server`), every limit (min and max values), and Android back on every
  screen and sheet of the step.
- Compare against the web: if a browser tool is available, run the web client of this copy
  (`npm run dev`, never `build` or `preview`) at a 384 px wide viewport against the same
  local server and compare screenshots side by side. Otherwise compare against the web code
  and say so in the report.
- Tick a checklist item only after it works on the phone. Write how it was checked when it is
  not obvious. Things that cannot be seen in a screenshot (for example a 260 ms slide) are
  marked "follows the code".
- Check the earlier steps still work where this step touched shared code (a short regression
  pass, listed in the Done entry).

## 10. Finish

1. Update `MIGRATION_PROGRESS.md`: a Done entry for the step (what was built, files, packages,
   deviations, device results table, Anthropic calls if any), "Next" set to the next step,
   and the Open stubs table.
2. Tick the parity items in `MIGRATION_PLAN.md` section 4. Update `KNOWN_BUGS.md`.
3. Commit once at the end: `RN migration Phase 3 step NN: <screen>`. A separate small commit
   for any server change (there should be none in Phase 3; ask Ben first). Never push.
4. Report to Ben in Hebrew, short: what works now on the phone, what was checked, any
   deviation, open questions. Then stop and wait for approval.
