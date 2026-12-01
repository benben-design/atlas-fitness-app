# Atlas React Native migration - plan (Phase 0)

Phase 0 output: inventory of the web client, the API it uses, the library mapping, the theme
plan, ranked risks and open questions. No code was written. Versions were checked on
2026-10-17 against the npm registry and the official docs listed in **Sources**.

How to use the parity checklist: tick an item only after it works in the React Native app on
Android and behaves like the web version. Items marked *(bug)* reproduce known web behavior that
is logged in `KNOWN_BUGS.md`. Port them as they are unless Ben decides otherwise.

---

## 1. Ground rules (from the migration brief)

- Work only on the current migration branch (the `DD-MM-YYYY_native-N` series:
  `17-10-2026_native-1`, `18-10-2026_native-2`, `19-10-2026_native-3`; named `rn-migration`,
  `rn-migration-2`, `rn-migration-3` until 2026-11-07), in `mobile/`. Never modify `client/`.
- Never deploy, never run Vercel commands, never push or merge without Ben asking.
- Never connect to Neon or set DATABASE_URL. Only the local `fitness_app_rn` database is used.
  Migrations only with Ben's approval. See `MIGRATION_PROGRESS.md` > Environment.
- Never print, copy or commit secrets, `.env` values, the keystore or `keystore.properties`.
- Server changes must be additive and backward compatible. Cookie auth keeps working exactly
  as today. Each server change gets its own small commit, so it can be ported to the original repo.
- No release `.aab` and no signing work until Phase 5, with Ben.
- Do not fix existing bugs. Log them in `KNOWN_BUGS.md` unless they block the current step.
- Phases end with a stop for Ben's approval.

---

## 2. Target stack (verified 2026-10-17)

| Item | Choice | Version | Notes |
|---|---|---|---|
| Expo SDK | **58** (recommended, see Q1) | `expo` 58.0.14 | Released 2026-10-15. `create-expo-app` still scaffolds SDK 57 until the SDK 58 Expo Go ships, so the project is created with an explicit SDK 58 template or upgraded right after creation |
| React Native | pinned by SDK | 0.88.0 | |
| React | pinned by SDK | 19.3.0 | |
| Language | **JavaScript** | - | Same as today. The `blank` template is JavaScript. No strong reason found to switch to TypeScript |
| Builds | Development build (`expo-dev-client` ~58.0.14), built **locally** with `npx expo run:android` | - | EAS cloud would upload the project to Expo's servers. Not needed for Phases 1-4 (see Q4) |
| Min Android | Android 7+ (SDK table) | - | The Capacitor app uses minSdk 24 (Android 7.0), so no device loses support |

Expo pins these native libraries for SDK 58 (`expo/bundledNativeModules.json`), so they are
installed with `npx expo install`, never by hand:
`react-native-reanimated` 4.7.1, `react-native-worklets` 0.13.0, `react-native-gesture-handler`
~3.3.0, `react-native-safe-area-context` ~5.10.1, `react-native-screens` ~4.30.0,
`react-native-svg` 15.16.0, `react-native-pager-view` 9.0.7, `react-native-webview` 14.0.1,
`react-native-view-shot` 6.1.1, `@shopify/react-native-skia` 2.14.0,
`@react-native-community/slider` 5.2.1, `@react-native-community/datetimepicker` 9.2.1,
`react-native-keyboard-controller` 1.22.7, `@react-native-async-storage/async-storage` 2.2.0,
`@react-native-community/netinfo` 12.0.1, and all `expo-*` modules at ~58.0.x.

---

## 3. Architecture of the new app

```
mobile/
  app/                     expo-router routes (file-based)
    _layout.js             fonts, splash, AuthProvider, Stack with guards
    signin.js, signup.js   auth (guard: signed out)
    onboarding.js          guard: signed in and not onboarded
    (tabs)/_layout.js      5 swipeable tabs, custom bottom bar (Navbar)
    (tabs)/workouts.js, index.js (home), history.js, progress.js, coach.js
    workouts/[id].js       routine detail, pushed over the tabs
    workout-active.js      full screen, no tab bar
    profile.js             full screen, own back button
  src/
    api/                   one module per resource (auth, exercises, routines, workouts, progress, coach, profile)
    lib/apiClient.js       apiFetch: base URL, Bearer header, single-refresh queue, session-expired event
    lib/tokens.js          expo-secure-store wrapper
    lib/storage.js         AsyncStorage wrapper (active session keys)
    lib/units.js           copied from client/src/lib/units.js (pure JS, unchanged)
    lib/revenuecat.js      react-native-purchases wrapper with the same exported functions
    hooks/                 useAuth, useWorkout, useRoutines, useExercises (ported)
    components/            one folder per component: Component.js + Component.styles.js
    theme/                 tokens (section 8)
  assets/                  fonts, logos, avatars, model
```

**Business logic is copied, not rewritten.** These files are platform-free and port almost line
for line: `units.js`, the routine/superset segment builders, Log-as-Done logic, PR detection,
insight calculations, week grids, and the onboarding plan configs. Only the view layer changes.

**API base URL (production safety).** `apiClient` reads `EXPO_PUBLIC_API_URL`. Dev builds default
to the local server: `http://10.0.2.2:3001` on the emulator, or `http://<LAN IP>:3001` on a
device. At startup, a non-release build throws if the URL contains `vercel.app`. The production
URL is set only in Phase 5. This closes isolation risk 6 in `MIGRATION_PROGRESS.md`. Dev builds
need cleartext HTTP to reach the local server (`expo-build-properties`), and only dev builds get it.

**Auth.** Bearer tokens (section 6) stored in `expo-secure-store`. The access token is also kept
in memory, so each request does not read secure storage. `apiFetch` keeps the exact behavior of
`client/src/lib/api.js`:
- On a 401 it makes one refresh call; concurrent 401s wait in the same queue and then retry once.
- If the refresh fails, it emits `session-expired` (an event emitter replaces the window event).
- `noSessionExpiry` suppresses that event.

**Persistence.** `localStorage` keys and shapes are kept identical in AsyncStorage
(`atlas_active_session`, `atlas_active_routine`, `atlas_workout_meta`, `atlas_last_workout_at`),
so `useWorkout` ports unchanged apart from async reads.

---

## 4. Parity checklist

### 4.1 App shell and navigation (`main.jsx`, `App.jsx`, `Navbar.jsx`)
- [x] Loading screen while the session is restored: circle logo with pulsing lime glow, "ATLAS" in Barlow Condensed 900 with glow, shimmering bar (verified on the device 2026-11-07, visuals through a preview route)
- [x] Error boundary: logo, "Something went wrong", "Reload App" button that restarts the JS app (verified on the device 2026-11-07)
- [x] Guards: signed out -> sign in; signed in but not onboarded -> onboarding; onboarded user opening onboarding -> My Workouts; signed-in user opening sign in or sign up -> Home. 2026-11-07: signed out -> sign in, not onboarded -> onboarding and signed in -> Home verified on the device. 2026-11-28 (emulator): `atlas-dev://onboarding` as an onboarded user lands on My Workouts after the tabs were visited, and on Home on a fresh start (the web's AppStart rule, see the step 01 Done entry)
- [x] A fresh app start always lands on Home (`/`), even if the last screen was another tab (verified on the device 2026-11-07)
- [x] Five tabs in this order: Workouts, Home, History, Progress, Coach (verified on the device 2026-11-07). **Changed on purpose 2026-11-30 (Ben):** the RN order is Workouts, History, Home, Progress, Coach, so Home sits in the middle; the web keeps its order (MIGRATION_PROGRESS.md, Decisions). Not a parity bug
- [ ] All five tabs stay mounted, so each keeps its state (including the 3D scene) when switching
- [x] Horizontal swipe between tabs: direction lock after 5px; switches past 30% of the width or on a fast flick (0.3 px/ms); rubber band at the first and last tab; ease-out snap of 120-320 ms (verified on the device 2026-11-07: switching, both rubber-band ends, no swipe from the top or bottom bar; thresholds and timing from the code)
- [ ] Swipe is ignored on the 3D canvas and inside the full-screen exercise picker
- [ ] Each tab page knows when it becomes active (`isTabActive`). History and Progress reload silently, and Coach shows its input bar only while active. 2026-11-07: the mechanism works on the device (placeholders show "(inactive)"); the page behaviors come with the pages
- [x] Bottom tab bar: lucide icons (Dumbbell, Home, Clock, BarChart2, MessageSquare), size 22, stroke 1.8; active tab in lime; sliding indicator; labels (verified on the device 2026-11-07)
- [x] Top bar: logo (tap -> Home and scroll to top), PRO badge when `is_pro_effective`, avatar button with username and a red dot when gender is not set -> Profile (verified on the device 2026-11-07. The web's scroll-to-top is a no-op on phones: the window does not scroll, the tab panes do)
- [ ] Routine detail slides over the tabs and closes back to the list. 2026-11-07: the placeholder opens full screen and back returns to the tabs
- [x] Android back: closes the exit dialog if open; on routine detail or Profile -> back; on Workouts, History, Progress or Coach -> Home; on Home -> "LEAVING?" dialog (STAY / LEAVE exits the app); on the active workout, auth or onboarding -> app goes to the background (session stays alive) (verified on the device 2026-11-07)
- [x] Status bar with light icons on the dark background (#0a0a0f); content respects the safe areas (verified on the device 2026-11-07)
- [ ] Splash stays until the first screen has rendered, with no white flash (splash background #0a0d16)
- [x] Layout stays left-to-right on a phone set to Hebrew or another RTL language. The web app is English and always LTR. Ben's phone is in Hebrew, and the Expo dev menu already renders mirrored there. Confirmed on the device on 2026-10-19: without an opt-out the app itself renders RTL. Fix: `expo-localization` config plugin with `supportsRTL: false` (section 9a) (verified on the device 2026-11-07)

### 4.2 Auth (`AuthPage.jsx`, `useAuth.jsx`)
- [x] One screen with Sign In / Sign Up modes; the toggle link switches mode and clears all fields and errors (verified on the device 2026-11-07)
- [ ] Sign-up-only fields (username, confirm password) slide in and out. 2026-11-07: they appear and disappear on the device; the 260 ms slide follows the code (not visible in screenshots)
- [x] Validation: username at least 2 characters (sign up), email must contain "@", password at least 6, passwords must match; message under each field (verified on the device 2026-11-07)
- [ ] Server error shown under the form (message from the server, or "Network error. Please check your connection and try again."). 2026-11-07: the server message verified on the device; the network message not triggered
- [ ] Button shows "Please wait..." while submitting; success -> Home (guards then route to onboarding if needed)
- [x] Session restore on launch: `/me`; on 401 one refresh, then `/me` again; on failure -> signed out (verified on the device 2026-11-07)
- [ ] Session-expired event (refresh failed during use) signs the user out
- [ ] RevenueCat configured on launch and `logIn(users.id)` whenever the user id becomes known; `logOut` on sign out
- [x] No "forgot password" (not in the web app either) (verified on the device 2026-11-07)

### 4.3 Onboarding (`OnboardingPage.jsx`)
- [x] Progress bar across birthday, goal, experience, equipment, profile, generate (verified on the emulator 2026-11-28)
- [x] Welcome: "Hey, {username}." and "Let's go" (verified on the emulator 2026-11-28)
- [x] Birthday: date picker limited to today; empty -> "Please enter your date of birth."; under 14 -> "Maybe in a few years" dialog with "I'll come back later" / "Continue anyway"; on continue, DOB is saved in the background (`PUT /api/profile`, never logs out on failure) (verified on the emulator 2026-11-28: empty, today with both gate buttons, 2000-11-28 with no gate, Clear in the dialog, DOB in the database right after Continue. On Ben's phone 2026-11-28: dates before 1970 were clamped to 1970-01-01 by the native picker; fixed with an explicit `minimumDate`, then 1969-01-15 saved)
- [x] Goal, experience, equipment: cards with icon, label and subtitle; the tapped card flashes for 200 ms, then the next step opens (verified on the emulator 2026-11-28, the flash caught in a capture; 200 ms follows the code)
- [x] Profile step: 8 avatar colors; gender buttons (tap again to clear); body weight with kg/lbs toggle; height in cm, or ft + in with conversion when toggling; field errors; "Continue" saves (`PUT /api/profile`, then updates the cached user); "Skip for now" (verified on the emulator 2026-11-28: the three errors, 70 kg stays 70 on toggling as on the web, 180 cm -> 5 ft 11 in -> 180.3, saved values in the database, Skip saves nothing. Tap-again-to-clear checked through the shared `GenderPills` on Profile)
- [x] Generate step: program card from the plan configs (split, routine chips, scheme, bio) for the chosen experience and goal (verified on the emulator 2026-11-28: intermediate Push / Pull / Legs 5 x 5, beginner Full Body 3 x 15)
- [x] "Build it" -> `PUT /api/onboarding` with `generate_plan: true` -> "Building your program..." -> after about 1.6 s opens My Workouts with the "Before your first workout" banner. 2026-11-26, verified on the web: Home opens right after the request, My Workouts at about 1.7 s, and the banner never appears (KNOWN_BUGS #13, ported as is). 2026-11-28 (emulator): ends on My Workouts with the step 03 stub logged; the routines are in the database (3 for intermediate and advanced); the Home flash timing follows the code
- [x] "I'll start empty" -> same call with `false` -> Home after about 0.5 s (verified on the emulator 2026-11-28: Home and stays, no routines)
- [x] Failure -> "Something went wrong. Please try again." on the generate step (verified on the emulator 2026-11-28 with the server stopped)

### 4.4 Home (`HomePage.jsx`)
- [ ] Greeting by time of day (7 variants with the username)
- [ ] Headline "Train smarter. / Not harder.", subtext, stats "12+ Muscle Groups" and "100+ Exercises"
- [ ] "Continue workout" (pulsing dot) only when an active session exists -> resume sheet: "RESUME WORKOUT", routine name, date and time; CONTINUE -> active workout; "Discard Workout" (deletes the session and clears the saved routine and meta); "Keep it for later"
- [ ] "START WORKOUT" -> start-workout sheet
- [ ] 3D model area with a lime spinner while loading, and hints "Tap a muscle to begin" / "Drag to rotate - Scroll to zoom" (pinch on mobile)
- [ ] Tapping a muscle opens the exercise panel with a dim overlay; tapping the overlay closes it
- [ ] 3D controls are disabled while the start-workout sheet is open

### 4.5 3D muscle model (`MuscleModel.jsx`, `MusclePreview.jsx`)
- [ ] Loads `ecorche.glb` (Draco-compressed, 703 KB); a placeholder body shows while it loads
- [ ] Bones in ivory (#e8dcc8, not tappable); mapped muscles in red (#c0392b); unmapped non-bone meshes at 40% opacity
- [ ] `MESH_TO_MUSCLE` (74 meshes -> 12 groups) copied unchanged (done in the spike: `src/data/muscleMeshes.js`)
- [ ] Tap a muscle: the tapped mesh turns gold (#f5c518), the camera animates to fit the whole group (+15%), and the exercise panel opens for that group
- [ ] Hovered or pressed mesh in lime with a floating label of the group name in capitals (on touch, the label shows during press)
- [ ] Drag to rotate (vertical angle limited to 30-150 degrees), zoom distance 1-10, auto-rotate while idle (speed 0.3)
- [ ] A drag of 4px or more does not count as a tap
- [ ] Initial camera fits the whole body (+4%) and the scene fades in once fitted
- [ ] Closing the panel animates the camera back to the saved full-body view
- [ ] Lighting: ambient, two directional lights, two point lights (one blue), hemisphere light; shadows
- [ ] Mini preview in the exercise panel header: target group in opaque lime, the rest faint; choosing a subgroup highlights its specific meshes (8 mappings) and dims the rest of the group; camera fits the group

### 4.6 Exercise panel and exercise sheets
- [ ] Panel: bottom sheet with drag-to-dismiss on the header (150px), "Exercises for {MUSCLE}", close button
- [ ] Subgroup tabs only when there is more than one subgroup: "All", then sorted with "Whole Muscle" last, with the label map
- [ ] States: "Loading exercises...", error message, "No exercises found for X."
- [ ] Exercise card: name, info button (details sheet), difficulty badge (beginner green, intermediate orange, advanced red), "+" (add to workout), description, equipment
- [ ] Details sheet: muscle and subgroup, name, difficulty and equipment badges, description; for routine items without a description, it loads the muscle's exercises to fill it in
- [ ] Add-to-workout step 1: "+ Create new workout" (inline name, max 150, Enter or arrow to continue) or a list of routines with "N ex."; "No workouts yet - create one above"
- [ ] Add-to-workout step 2: "Adding to X", back; grip pills (PRO/SUP/HAM/MIX) when the exercise has grips; Sets 1-10 (default 3); Reps 1-50 (10) or RIR 1-4 (2; sends reps 10 + rir); duration exercises use seconds 15-300 in 15s steps (default 30); Weight (empty = bodyweight, user's unit); Rest 15-300 in 15s steps (60)
- [ ] Confirm creates the routine if new, adds the item, shows "Added to X" for 1.4 s, then closes; errors "Could not create workout" / "Could not add exercise"
- [ ] *(bug)* A network error during "Add to workout" leaves the spinner stuck (KNOWN_BUGS #9)

### 4.7 Start workout sheet (`StartWorkoutSheet.jsx`)
- [ ] "START WORKOUT" sheet with drag-to-dismiss
- [ ] "Continue Last Workout" when a session is active
- [ ] "EMPTY WORKOUT" -> saves `{ id: null, name: 'Quick Workout', items: [] }`, starts a session, opens the active workout
- [ ] "OR PICK A ROUTINE": 3 skeletons while loading; "No routines yet - create one in My Workouts."; routine rows with "N exercises"; tapping one loads it, saves it as the active routine, starts a session and opens the active workout (spinner on that row, others disabled)
- [ ] *(bug)* If loading the routine fails, every row stays disabled (KNOWN_BUGS #10)

### 4.8 My Workouts (`MyWorkoutsPage.jsx`)
- [x] Header "My Workouts / Your saved routines", "New" and "AI Generate" buttons (verified on Ben's phone 2026-11-28; positions within about 1 dp of Chrome at 384 px)
- [x] "Before your first workout" banner after onboarding, dismissible (verified on Ben's phone 2026-11-28. As on the web it does not show right after "Build it" (KNOWN_BUGS #13); it shows when the page mounts fresh with the request's flag, e.g. after Profile and back; "×" dismisses it)
- [x] 3 skeletons while loading; error text (verified on Ben's phone 2026-11-28: "Could not load workouts" with the server stopped, no New Workout button, no templates. The skeleton shows for a few ms against the local server and follows the code: 3 cards, lines 11 px, shimmer 0.3 <-> 0.7 over 1.4 s, short line 0.2 s later)
- [x] Routine card: name, description, "N exercises", "~X min" (`max(5, round(n*4/5)*5) + 15`), last-updated date ("17 Oct"); tap -> routine detail (verified on Ben's phone 2026-11-28: 5 exercises -> "~35 min", 0 -> no duration, one-line ellipsis. The code wins over this item: the date is `display: none` at 600 px and below, so the phone shows none)
- [ ] "Start" (disabled with 0 items) loads the routine and opens the active workout; "Could not start workout" toast
- [x] "..." menu: "Log as done", "Duplicate" (toast '"X" created'), "Delete" (bottom confirm sheet "Delete this workout? This cannot be undone." -> toast '"X" deleted') (verified on Ben's phone 2026-11-28: menu 6 dp under the button, right-aligned, closes on an outside tap; "Log as done" dimmed and inert at 0 exercises, otherwise it loads the routine and calls the step 06 stub; confirm sheet Cancel / Delete; both toasts. Layering and scroll placement as on the web, KNOWN_BUGS #16)
- [x] "New Workout" button under the list; empty state "No workouts yet" / "Create your first routine or start with a template" (verified on Ben's phone 2026-11-28, within 0.7 dp of Chrome)
- [x] Templates section ("Start with a template" when empty, otherwise "Templates"): "Use" creates the routine and opens it (verified on Ben's phone 2026-11-28: both titles; "Use" on Pull Day opened its detail; buttons disabled while creating)
- [x] Create modal: name required ("Give your workout a name"), max 150, "Creating...", success -> routine detail (verified on Ben's phone 2026-11-28: the error and red border, 160 typed -> 150 kept, the error clears on typing, "Creating…" stays with the server stopped (KNOWN_BUGS #17), a created routine opens its detail and is first in the list. The modal sits on the keyboard as on the web)
- [ ] AI Generate -> generate sheet; non-PRO -> paywall "Workout Generator"
- [ ] Log as done -> Log-as-Done sheet -> summary overlay -> Continue -> History
- [x] Toasts last 2.5 s (follows the code: `useToast`, the web's uncleared 2.5 s timers. Seen on the phone: position 12 dp above the tab bar, wrapping)

### 4.9 Routine detail (`WorkoutDetailPage.jsx`)
- [x] "<- My Workouts"; skeleton; "Workout not found" / "Could not load workout" (verified on Ben's phone 2026-12-01, step 04 round J53: "Could not load workout" with "← MY WORKOUTS". "Workout not found" needs a deleted or foreign id, reachable only by deep link; same code path)
- [x] Title: tap to rename inline (Enter or leaving the field saves, Escape cancels, max 150) (verified on the phone 2026-11-30 / 12-01: A3, A4, H41, J52. Escape has no key on the soft keyboard, KNOWN_BUGS Notes)
- [x] "N exercises" and "+ add"; "START WORKOUT" when there are items; empty state (verified on the phone: A1, A2, E25)
- [x] Drag to reorder with a long press (500 ms, 8px tolerance); a superset moves as one block and its members cannot be dragged on their own; the new order is saved and reverted with "Could not reorder" on failure (verified on the phone 2026-12-01: G36-G40, auto-scroll at the edge, J50)
- [x] Item row: name; "grip: PRO" when the exercise has grips; summary ("3x10", "3 sets - RIR 2", "3x30s", plus weight and rest); info -> details; X removes immediately (verified on the phone: E26-E28, K56)
- [x] Tap the name to expand the editor: Sets 1-20 (hidden inside a superset), Reps 1-100 or RIR 1-4 toggle, Duration 15-300 in 15s steps, Weight in the user's unit, Rest (hidden inside a superset), Notes (max 200); Save shows "Saved" for 0.8 s; "Could not save changes" toast (verified on the phone 2026-12-01: E29-E33, I43-I44 in lbs, J49)
- [x] Superset block: "Superset" label, "Dissolve" (members become regular items), SETS 1-20 (updates every member), REST 15-600 in 15s steps, numbered members (verified on the phone 2026-12-01: F34, F35, J51, K55)
- [x] "+ Add Exercise" -> exercise picker (verified on the phone: B5)
- [x] Superset created from the picker -> "Superset added - N exercises" (verified on the phone: D22)
- [x] *(bug)* Creating a superset with a weight entered throws, and the picker stays on "Adding..." (KNOWN_BUGS #1) (fixed in RN only; verified on the phone: D22 with 20 / 7.5 / 100 kg)
- [x] *(bug)* "START WORKOUT" from this page drops the superset rest times (60 s used) and the session cannot be resumed after "Save & Continue Later" (KNOWN_BUGS #3, #4) (#3: the payload carries `superset_groups`, fixed in RN only; the button is a stub until step 05, which checks it in the active workout together with #4)

### 4.10 Exercise picker and config sheets (`ExercisePicker.jsx`, `ExerciseConfigSheet.jsx`, `SupersetConfigSheet.jsx`)
- [x] Full screen; hides the top bar and tab bar; search field focused on open (**changed on purpose 2026-11-30, Ben:** the RN picker opens with the keyboard down, the search is focused only when tapped, and dragging the list closes the keyboard; MIGRATION_PROGRESS.md, Decisions. Not a parity bug); clear button (verified on the phone 2026-11-30: B5, B7)
- [x] Muscle chips: "All" plus groups in fixed order (chest, back, shoulders, biceps, triceps, quads, hamstrings, glutes, calves, abs, forearms, traps), only those present (verified on the phone: B6)
- [x] Normal mode: info -> details; "+" -> config sheet -> adds the item (row shows "-"); "-" removes it (verified on the phone: B8, C12, C17; failures J46, J53b)
- [x] Config sheet: "Add exercise", name, grip pills, Sets 1-10, Reps 1-50 / RIR 1-4, Duration 15-300, Weight, Rest 15-300, "Add to Workout" (verified on the phone: C10-C16; header and ✕ stay above the keyboard after KNOWN_BUGS #39)
- [x] Superset mode ("+ Create Superset" / "Cancel Superset"): tapping rows checks them (rows already added are disabled); floating button "Select N more" / "Add N as Superset" (verified on the phone: D18, D19)
- [x] Superset config: "Superset / N exercises", Rounds 1-20 (3), Rest 15-300 (60), per exercise Reps 1-50 (10) and Weight, "Add Superset" (verified on the phone: D20-D22; failure J47, J53b keeps the selection, #31)
- [x] Closing with changes -> "Leave picker? Your changes are saved" with "Leave" / "Keep adding"; "Done" closes (verified on the phone: B9, D23, D24)
- [x] "Could not load exercises - please refresh"; "No exercises match your search" (verified on the phone: B7, J48)

### 4.11 Generate routine (`GenerateRoutineSheet.jsx`)
- [ ] "GENERATE WORKOUT / AI builds a routine for you"
- [ ] Chips: Goal (Muscle Gain, Fat Loss, Strength, Endurance), Equipment (Full Gym, Dumbbells, Bodyweight, Home Gym), Days per week (3/4/5, default 4), Session length (45/60/75/90, default 60)
- [ ] "GENERATE WITH AI" -> spinner and "BUILDING YOUR ROUTINE..."; controls and closing are disabled meanwhile
- [ ] 403 PRO_REQUIRED -> closes and opens the paywall; success -> opens the new routine (from My Workouts) or adds a notice in the coach chat; error text

### 4.12 Log as done (`LogAsDoneSheet.jsx`)
- [ ] Confirm step: routine tag, "LOG AS DONE", "Did everything go as planned?", "AS PLANNED" / "REVIEW & EDIT"
- [ ] Review step: back; exercise cards with muscle and name; skip/include toggle; SETS 1-20; REPS (or SECS) and weight; expand to per-set rows; "Custom sets - tap to edit"; "Reset - same for all sets"
- [ ] Superset blocks with ROUNDS 1-20 and REST (display only)
- [ ] "LOG WORKOUT" / "LOGGING...": creates a session, posts every set in order, finishes the session, then shows the summary overlay
- [ ] Failure -> "Something went wrong. Please try again." and back to review
- [ ] *(bug)* Set errors are not checked; a failure halfway leaves a partial session (KNOWN_BUGS #8)

### 4.13 Active workout (`ActiveWorkoutPage.jsx`, `useWorkout.js`, `QuickLogPicker.jsx`)
- [ ] Full screen, no tab bar; header: EXIT, routine name in capitals, elapsed timer (mm:ss), FINISH
- [ ] FINISH is disabled while logging, and when the routine has items but no set was logged
- [ ] No routine -> "No workout selected" with "<- Back to Home"
- [ ] Session persisted to storage (`atlas_active_session` with `session_id`, `started_at`, `sets`) and restored on launch
- [ ] The first logged set starts a session automatically if none exists
- [ ] Exercise block: muscle, name, plan ("3x10 - 60kg", "s" for duration); collapsed rest badge; "n/sets done"; chevron; tap to open or close
- [ ] Logged sets: "SET n", reps or seconds, weight or "bw", delete (no confirmation)
- [ ] Open block: REST banner with mm:ss and SKIP; REPS/SECS and weight inputs (weight defaults to the planned weight or "0"; when the block opens, it prefills from the last logged set); set dots; error text; "LOG SET n"; "NEXT EXERCISE ->"
- [ ] PRO suggestion pill "^ X kg suggested" when the weight is empty or 0 (`GET /api/coach/suggestions` for `is_pro_effective`); tap fills the weight; x dismisses
- [ ] Logging a regular set starts that exercise's rest timer (`rest_secs` or 60)
- [ ] Superset block: "SUPERSET A/B/...", "x/y ROUNDS", round dots; the active member is the first with the fewest sets; members show a check once their round is done; after the last member logs, the group rest timer starts (group rest or 60)
- [ ] Quick workout (no items): "ADD EXERCISE" -> exercise picker (search, chips, flash on add, no duplicates) -> new item 3x10, 60 s rest, opened; hint "Tap ADD EXERCISE to start your workout"
- [ ] "N sets logged" footer
- [ ] Exit sheet "Exit Workout?" with "You've logged N sets so far." or "No sets logged yet."; "Save & Continue Later" (stores pause info, -> Home); "Discard Workout" (deletes the session -> My Workouts); "Keep Going"
- [ ] Timers pause while the exit sheet is open; time away after "Save & Continue Later" does not count toward the elapsed time
- [ ] Rest timers count down in 1 s ticks (web behavior; see risk R9 about background timing)
- [ ] FINISH -> finishes the session -> summary overlay -> Continue -> History
- [ ] Summary duration is the elapsed time plus 15 minutes (web rule, see Q10)

### 4.14 Workout summary (`WorkoutSummaryOverlay.jsx`)
- [ ] Check ring, "WORKOUT COMPLETE", X and CONTINUE both continue
- [ ] Stats: DURATION ("1h 2m" / "12m 5s" / "40s", only when > 0), SETS, VOLUME (sum of weight x reps, in the user's unit, with thousands separators)
- [ ] EXERCISES list with set counts
- [ ] PERSONAL RECORDS: an exercise counts when today's max weight >= the all-time PR (so a first-ever exercise counts)
- [ ] Streak line: "N week streak" or "Start your streak - come back next week!"
- [ ] "SHARE WORKOUT" -> share sheet

### 4.15 Share sheet and share cards (`WorkoutShareSheet.jsx`, `*ShareCard.jsx`, `PhotoWorkoutCard.jsx`, `shareWorkout.js`)
- [ ] Header "Share / Workout Card | Streak Card | PR Card | Photo Card"; drag-to-dismiss
- [ ] Preview of the 390x693 card scaled to 74%
- [ ] Card type pills: Summary, Streak (loads the heatmap on first select), PR (only when there are PRs; uses the first PR), Photo
- [ ] Theme pills Dark / Light / Glass (transparent), hidden for Photo
- [ ] Photo: "+ Choose Photo" / "Change Photo" opens the photo library (no camera); denied -> "Photos access denied. Enable it in Settings."; hint "Choose a photo above to share your workout"
- [ ] SHARE WORKOUT: captures the card as a 1170x2079 PNG and opens the Android share sheet (title "My Atlas Workout", dialog "Share your workout"); error 'Could not share. Try "Save Image" instead.'
- [ ] SAVE IMAGE: saves the PNG `atlas-workout-YYYY-MM-DD.png` (see Q11 for how this should behave on Android)
- [ ] Workout card: grid texture, corner accent, "ATLAS" + date, accent line, "WORKOUT COMPLETE" + routine name, Duration / Sets / Volume, top 3 exercises, streak, muscle tags, "Atlas Fitness" watermark; dark, light and transparent palettes
- [ ] PR card: PR hexagon badge with glow, weight, exercise, "Personal Record"
- [ ] Streak card: big number, "WEEK(S) STREAK" or hint, "MY CONSISTENCY" 13x7 grid, loading placeholder
- [ ] Photo card: photo background or placeholder, top and bottom gradients, frosted stats panel, watermark

### 4.16 History (`WorkoutHistory.jsx`)
- [ ] "Workout History / Your last 30 sessions"
- [ ] Stat cards: Total Sessions, Total Sets, This Week (from `/api/progress/stats`), Top Muscle
- [ ] Silent reload when the tab becomes active
- [ ] Skeletons; "Could not load history - please try again"; empty state (dumbbell icon, "No workouts yet", hint)
- [ ] Session card: date ("Fri, 17 Oct 2026"); duration "N min" (+15 rule), "In progress" when unfinished, or hidden for Log-as-Done sessions (under 60 s); share button (finished only); delete with confirm "Delete this workout and all its sets?"
- [ ] Muscle pills "chest - 3 sets"; "Show sets" / "Hide sets" table (Exercise, Reps, Weight with unit)
- [ ] Share from History opens the share sheet with that session's date, sets and duration
- [ ] *(bug)* Sharing a Log-as-Done session from History shows a 15 minute duration (KNOWN_BUGS #5)

### 4.17 Progress (`ProgressPage.jsx`)
- [ ] "PROGRESS"; skeleton blocks; silent reload when the tab becomes active; staggered entry animations
- [ ] Stat strip: this week "x / goal" (goal editable inline 1-14, saved, reverted on failure, toast "Goal updated", lime when met); streak "N wk(s)"; total sessions; weekly goal progress bar
- [ ] Section headers (pip, label, line)
- [ ] Weekly Frequency: last 8 Sunday-based weeks; current week labeled "NOW"; value labels; dashed goal line "GOAL n"; bars lime when at goal, faint lime above 0, a small baseline stub at 0; current week outlined; tooltip "n sessions"; insight "x/8 weeks on target - avg y/wk" or "Avg y sessions/week"; empty state "Your consistency chart starts here"
- [ ] Strength Progress: exercise picker (logged exercises); range 30D / 90D / All (default 90D); "PR X kg" with "Target: Y kg" and a check when reached; insight ("+5 kg in 90 days", "No change in ..."); smooth line, PR points larger with a dark outline; dashed target line; empty states ("Your strength journey starts here", 'No data in this range - try "All"', "Add weight to your sets to track strength progress")
- [ ] Target editor: "+ Set target weight" or "Target: X kg - edit" -> input with Save / Remove / X; toasts "Target saved", "Target removed"
- [ ] Weekly Volume: 4W / 8W / 12W (default 8W); highest week in lime, others faint; axis "12k"; tooltip with thousands separators; insight ("Volume up 12% vs last week", "First week of data", "Volume consistent week-over-week"); hint "Total weight x reps across all exercises"; empty state "Volume tracking unlocks here"
- [ ] Consistency: 13-week heatmap, Monday rows, M / W / F labels, month labels, 4 intensity levels with glow, future days empty, Less ... More legend; insight "Goal hit - x/y this week" or "x/y sessions this week"; empty state "Build your training streak"
- [ ] *(bug)* lbs users see a wrong target right after saving it (KNOWN_BUGS #6)
- [ ] *(bug)* Heatmap days may be shifted by one day east of UTC (KNOWN_BUGS #7)

### 4.18 Coach (`CoachPage.jsx`)
- [ ] Header "COACH / Your AI training partner"; "Generate Routine" (non-PRO -> paywall "AI Workout Generator"); "History" toggle; "+ New chat" and "Clear chat" when messages exist and nothing is streaming; PRO badge ("PRO - price" for paying users when RevenueCat is available, otherwise "PRO")
- [ ] Every visit starts a fresh chat; the conversation list loads on open and after each message
- [ ] History panel: title and relative time ("just now", "5m ago", "3h ago", "2d ago", date); delete per row; "No previous conversations"; tap loads the conversation with ratings
- [ ] Monthly warning at 135-149 messages: "You've used N of your 150 monthly messages."
- [ ] Empty state: brain icon, "Ask your coach anything", 4 suggestion chips that fill the input
- [ ] User bubble (plain text) and coach bubble (markdown); typing dots before the first token; auto scroll to the bottom on every update
- [ ] Send: non-PRO -> paywall "AI Coach"; 403 PRO_REQUIRED -> remove the placeholder and open the paywall; 429 MONTHLY_LIMIT_REACHED -> "That's your 150 messages for this month ... ready again on {reset date}"; other errors -> "Sorry, something went wrong. Please try again."
- [ ] Reply streams token by token (`data:` lines with `{ text }`, `[DONE]`); reads `X-Conversation-Id` and `X-Monthly-Message-Count`. See KNOWN_BUGS #2: today the server buffers the stream
- [ ] After the stream: loads the saved message id so the reply can be rated
- [ ] Ratings: thumbs up / down (optimistic, reverted on failure); "Thanks for the feedback"; thumbs down opens "What was wrong with this response? (optional)" (max 2000) with "Submit feedback" / "Cancel" and "Report as harmful or inappropriate" -> "Reported - thank you, we'll review this."; offline message; error message
- [ ] Input bar fixed above the keyboard, only while the Coach tab is active: "Ask your coach...", disabled while streaming, send button; the keyboard's send key sends
- [ ] Permanent disclosure under the input: "Responses are AI-generated and can be inaccurate - not medical advice."
- [ ] Routine generated from Coach -> coach notice "Your personalised routine has been saved to My Workouts!..."

### 4.19 Paywall (`PaywallSheet.jsx`, `revenuecat.js`)
- [ ] Sparkle, "UNLOCK {FEATURE}", "Get unlimited access to AI-powered training tools", 3 bullets (AI Coach - 150 messages/month; AI Workout Generator; Smart weight suggestions)
- [ ] CTA states: "COMING SOON" (purchases unavailable), "LOADING...", "GO PRO - price", "RETRY" ("Couldn't load pricing. Tap to retry."), "PROCESSING...", "PLEASE WAIT..."
- [ ] Purchase: cancel -> back to ready; PRO active -> unlock locally, refresh the user from the server, close; purchase without the entitlement -> "Purchase received - activating PRO. Tap Restore in a moment if it doesn't unlock."; failure -> "Purchase failed. Please try again."
- [ ] "Restore purchases" -> unlock, or "No active purchases found to restore." / "Couldn't restore purchases. Please try again."
- [ ] "Maybe later"; drag-to-dismiss
- [ ] PRO features gated on `is_pro_effective`; price and restore are tied to the raw `is_pro`

### 4.20 Profile (`ProfilePage.jsx`, `AvatarCharacter.jsx`)
- [x] Top bar: back, "My Profile", Save (spinner) (verified on the emulator 2026-11-28; the spinner follows the code)
- [x] Loads `GET /api/profile`; spinner (verified on the emulator 2026-11-28; with the server stopped the form stays empty and silent, as the web's empty catch)
- [x] Avatar preview: female or male PNG on the chosen color (male by default; "other" shows initials); username; PRO badge; gender label or "No gender set" (verified on the emulator 2026-11-28: male PNG, "No gender set", female PNG with "FEMALE", "DC" initials on pink with "OTHER", PRO badge here and in the top bar, initials in the top bar after Save. PRO came from a temporary `comp_pro_expires_at` on a throwaway user, reset to NULL and the user deleted through the API afterwards)
- [x] 8 avatar colors; gender pills (tap again to clear); date of birth (up to today); body weight with kg/lbs conversion when toggling (1 decimal); height in cm, or ft + in with conversion (verified on the emulator 2026-11-28: 70 -> 154.3 -> 70, 180 -> 5 ft 11 in -> 180, gender cleared by a second tap)
- [x] Save: sends height only if 50-300 cm and weight only if 0-600 kg; updates the cached user; goes back; error text (verified on the emulator 2026-11-28: a 20 cm height is not sent, weight and color saved, the top bar avatar recolors at once, "Failed to save" with the server stopped; the 600 kg limit follows the code)
- [x] "Sign Out" -> sign-in screen (verified on the emulator 2026-11-28)
- [x] "Delete Account" -> dialog: warning text, password field, "Permanently Delete" (disabled until a password is typed), "Cancel"; the dialog cannot be closed while deleting; success signs out -> sign-in screen; error shown (verified on the emulator 2026-11-28: disabled when empty, "Incorrect password.", Cancel, success -> sign in with the user and its routines gone; no-close-while-deleting follows the code)

### 4.21 Not ported
- `ProfileSheet.jsx`: not imported anywhere (dead code)
- `@mui/material` and `@emotion/*`: in `package.json` but never imported
- Desktop layout (breakpoints above 600px), hover effects, the desktop top navigation links
- Live-reload and Vite proxy setup
- Legal pages (`privacy.html`, `terms.html`, `support.html`, `delete-account.html`) stay on the web client. The app links to their URLs where needed

---

## 5. API inventory

Server auth: **none** = public; **auth** = `requireAuth` (reads the `access_token` cookie);
**cookie** = the route reads a cookie itself; **PRO** = `requireAuth` + `requirePro` (403
`PRO_REQUIRED`). All routes are under the global limit of 200 requests per minute per IP.
Today's transports: `authFetch` (cookies + single refresh retry), `fetch+cookies` (credentials
include, no retry), `fetch` (no auth). In the RN app, every call except the public exercise and
register/login calls goes through `apiFetch` with Bearer.

| # | Method + path | Server auth | Web caller (transport) | Notes |
|---|---|---|---|---|
| 1 | POST /api/auth/register | none, 20 per 15 min per IP | useAuth.signUp (fetch+cookies) | Sets both cookies; 409 duplicate email or username |
| 2 | POST /api/auth/login | none, 20 per 15 min | useAuth.signIn (fetch+cookies) | 401 "Invalid email or password." |
| 3 | POST /api/auth/logout | none | useAuth.signOut (fetch+cookies) | Clears cookies; no server-side revocation |
| 4 | POST /api/auth/refresh | cookie (`refresh_token`) | api.js tryRefresh, useAuth restore and refreshUser (fetch+cookies) | New access token only; refresh token not rotated (expires 7 days after login) |
| 5 | GET /api/auth/me | cookie (`access_token`, read directly, not `requireAuth`) | useAuth restore and refreshUser (fetch+cookies) | Returns `{ user }` |
| 6 | DELETE /api/auth/account | auth | ProfilePage (authFetch) | Body `{ password }` |
| 7 | PUT /api/onboarding | auth | OnboardingPage (authFetch) | `{ goal, experience, equipment, generate_plan }` |
| 8 | GET /api/profile | auth | ProfilePage (authFetch) | |
| 9 | PUT /api/profile | auth | ProfilePage, OnboardingPage (authFetch, onboarding uses `noSessionExpiry`) | |
| 10 | GET /api/exercises/:muscle | none | useExercises, ExerciseDetailSheet (fetch) | Dev adds a `?t=` cache buster |
| 11 | GET /api/exercises | none | ExercisePicker, QuickLogPicker (authFetch) | Public, but called with authFetch |
| 12 | POST /api/workouts/sessions | auth | useWorkout.startSession, LogAsDone (authFetch) | `{ session_id }` |
| 13 | PATCH /api/workouts/sessions/:id/finish | auth | useWorkout.finishSession, LogAsDone | |
| 14 | DELETE /api/workouts/sessions/:id | auth | useWorkout.discardSession, WorkoutHistory | |
| 15 | POST /api/workouts/sets | auth | useWorkout.logSet, LogAsDone | |
| 16 | DELETE /api/workouts/sets/:id | auth | useWorkout.deleteSet | |
| 17 | GET /api/workouts/history | auth | WorkoutHistory | Last 30 sessions with nested sets (sets have no `exercise_id`) |
| 18 | GET /api/routines | auth | useRoutines, AddToWorkoutSheet, StartWorkoutSheet | |
| 19 | POST /api/routines | auth | useRoutines.create, AddToWorkoutSheet | |
| 20 | GET /api/routines/templates | auth | MyWorkoutsPage | |
| 21 | POST /api/routines/from-template/:tplId | auth | useRoutines.fromTemplate | |
| 22 | GET /api/routines/:id | auth | MyWorkoutsPage, StartWorkoutSheet, WorkoutDetailPage | `items[]` + `superset_groups[]` |
| 23 | PUT /api/routines/:id | auth | WorkoutDetailPage (rename) | |
| 24 | DELETE /api/routines/:id | auth | useRoutines.remove | |
| 25 | POST /api/routines/:id/duplicate | auth | useRoutines.duplicate | |
| 26 | POST /api/routines/:id/items | auth | AddToWorkoutSheet, ExercisePicker, WorkoutDetailPage | |
| 27 | PUT /api/routines/:id/items/:itemId | auth | WorkoutDetailPage (editor, superset sets, superset assignment) | |
| 28 | DELETE /api/routines/:id/items/:itemId | auth | WorkoutDetailPage, ExercisePicker | |
| 29 | PATCH /api/routines/:id/items/reorder | auth | WorkoutDetailPage | `{ orderedIds }` |
| 30 | POST /api/routines/:id/supersets | auth | WorkoutDetailPage | `{ rest_secs }` |
| 31 | PUT /api/routines/:id/supersets/:groupId | auth | WorkoutDetailPage | |
| 32 | DELETE /api/routines/:id/supersets/:groupId | auth | WorkoutDetailPage | |
| 33 | GET /api/progress/stats | auth | ProgressPage, WorkoutHistory, WorkoutSummaryOverlay | |
| 34 | GET /api/progress/logged-exercises | auth | ProgressPage | |
| 35 | GET /api/progress/strength/:id | auth | ProgressPage, WorkoutSummaryOverlay (PRs) | |
| 36 | GET /api/progress/goals | auth | ProgressPage | |
| 37 | PUT /api/progress/goals/weekly | auth | ProgressPage | |
| 38 | PUT /api/progress/targets/:id | auth | ProgressPage | |
| 39 | DELETE /api/progress/targets/:id | auth | ProgressPage | |
| 40 | GET /api/progress/volume | auth | ProgressPage | |
| 41 | GET /api/progress/heatmap | auth | ProgressPage, WorkoutShareSheet (streak card) | `workout_date` = `started_at::date` |
| 42 | POST /api/coach/chat | PRO | CoachPage (authFetch, stream read with `getReader()`) | SSE; headers `X-Conversation-Id`, `X-Monthly-Message-Count`; 429 `MONTHLY_LIMIT_REACHED` with `reset_date` |
| 43 | GET /api/coach/conversations | PRO | CoachPage | `{ conversations }` |
| 44 | GET /api/coach/messages?conversation_id= | PRO | CoachPage | `{ messages }` with id, rating, is_harmful |
| 45 | GET /api/coach/messages/latest?conversation_id= | auth | CoachPage | `{ id }` |
| 46 | POST /api/coach/messages/:id/rating | auth, plus a rating limiter | CoachPage MessageFeedback | `{ rating, feedback_text, is_harmful }` |
| 47 | DELETE /api/coach/conversations/:id | PRO | CoachPage | |
| 48 | GET /api/coach/suggestions | PRO | ActiveWorkoutPage | `{ suggestions }` |
| 49 | POST /api/coach/generate-routine | PRO | GenerateRoutineSheet | 201 with `data.routine_id` |
| - | PUT /api/workouts/sets/:id | auth | not called | |
| - | POST /api/webhooks/revenuecat | shared secret | server to server | Writes `users.is_pro`; no sandbox filter |
| - | GET /api/health | none | not called | Does not report the DB name |

Other network use: Google Fonts (web only; the RN app bundles fonts), RevenueCat SDK, and
Anthropic (server only).

---

## 6. Server change plan: Bearer auth next to cookies (Phase 1, own commit)

Every place that reads a cookie today: `middleware/auth.js` (`requireAuth`),
`routes/auth.js` `/me` (access cookie), and `/refresh` (refresh cookie).

Proposed additive changes. All of them are in `server/middleware/auth.js` and `server/routes/auth.js`:
1. One helper `getAccessToken(req)`: returns the `Authorization: Bearer <token>` value when that
   header is present, otherwise the `access_token` cookie. `requireAuth` and `/me` use it.
   Browsers never send this header today, so the web path is unchanged.
2. Native clients opt in to token responses with a request header (proposal: `X-Auth-Mode: token`).
   With it, `/login` and `/register` return `{ user, access_token, refresh_token }` in the body and
   do **not** set cookies. This keeps React Native's native cookie jar empty. Without the header,
   nothing changes: tokens never appear in a web response body.
3. `/refresh` accepts `{ refresh_token }` in the body when the opt-in header is present and
   returns `{ success, access_token }`. Same secret, same TTLs, same rule that the refresh token
   is not rotated (parity).
4. `/logout` is unchanged. A native logout deletes the tokens from secure storage (the server
   has no revocation today).
5. No change to CORS (React Native sends no Origin), the coach stream, account deletion or
   `requirePro`. All of them sit behind `requireAuth`.

Verification for that commit: the web client logs in with cookies against the local server; a
cookie-authenticated `GET /api/routines` still works; a Bearer-authenticated request works; refresh
and logout work in both modes.

Open decisions: the opt-in header name, and whether native sessions should keep the 7-day hard
expiry (Q8).

---

## 7. Library mapping

| Web (today) | React Native | Version (2026-10-17) | Reason |
|---|---|---|---|
| react-router-dom 7 | **expo-router** (React Navigation underneath) | ~58.0.23 (SDK pin) | Expo's default. `Stack.Protected` guards map 1:1 to PublicRoute / OnboardingRoute / ProtectedRoute (`redirectTo` is SDK 58+). Android back is handled by the navigator |
| AppLayout swipe tabs (custom) | Material top tabs placed at the bottom, with the custom Navbar as tab bar. **Update 2026-10-19:** expo-router 58.0.23 ships them itself as `expo-router/js-top-tabs` (`TopTabs`, a vendored material-top-tabs already wired to the router), so `@react-navigation/material-top-tabs` and `integrateWithRouter` are not needed. It imports `react-native-tab-view` (pure JS, not in the SDK list), which needs `react-native-pager-view`. **Update 2026-11-07:** Phase 2 uses a custom pager instead (`src/components/TabPager.js`, Reanimated + Gesture Handler), which reproduces the web's swipe rules exactly; pager-view and tab-view are not installed | pager-view 9.0.7 (pin), not used | All 5 pages stay mounted like today |
| CSS Modules + global.css | `StyleSheet.create` in co-located `*.styles.js` + `src/theme/` tokens | - | No styling library; same one-file-per-component structure |
| @mui/material, @emotion | none | - | Not used anywhere in `client/src` |
| @dnd-kit (core, sortable) | **react-native-reorderable-list** (fallback: react-native-sortables) | 0.18.1 (2026-07) / 1.10.1 (2026-09) | Vertical list reorder with long press and auto-scroll; superset blocks are single list items. `react-native-draggable-flatlist` was last released 2025-05, so avoid it. Check with Gesture Handler 3 in Phase 3 |
| recharts 3 | **react-native-gifted-charts** (fallback: victory-native) | 1.4.81 (2026-10) / 42.0.1 | SVG-based on `react-native-svg` (already needed for icons). Has bar and line charts, reference lines, value labels and custom data points, enough for the frequency, volume and strength charts. victory-native needs Skia (larger APK). The heatmap is plain Views |
| react-markdown 10 | **react-native-marked** | 8.3.2 (2026-09) | Maintained. `react-native-markdown-display` was last released 2023-12. Check rendering cost while the reply streams |
| html2canvas | **react-native-view-shot** (`captureRef`) + `expo-file-system` | 6.1.1 (pin) | Renders an off-screen 390x693 card to PNG at 3x. Transparent PNG, blur and glow fidelity are tested in Phase 4 |
| three, @react-three/fiber 8, drei 9 | **@react-three/fiber 9** (`/native`) + **expo-gl** + **@react-three/drei 10** (`/native`) + three | 9.8.2 / ~58.0.3 / 10.7.9 / 0.186.1 (pinned) | R3F 9 pairs with React 19. Verified on device in the spike: Draco does not work (no Web Workers), so the app ships a decoded GLB. Metro resolves `three` to its ES module build. Meshopt is off (its decoder needs WebAssembly, which Hermes lacks) |
| @capacitor/camera | **expo-image-picker** (`launchImageLibraryAsync`) | ~58.0.10 (pin) | The docs say no permission request is needed to open the library. Block CAMERA and RECORD_AUDIO with the config plugin, and check which storage permissions end up in the manifest |
| @capacitor/share | **expo-sharing** (`shareAsync` with the PNG file URI) | ~58.0.19 (pin) | Shares a file to other apps, like `Share.share({ files })` |
| @capacitor/status-bar | **expo-status-bar** + `react-native-safe-area-context` + `expo-system-ui` | pins | Edge-to-edge is the default on modern Android; insets come from safe-area-context |
| @capacitor/splash-screen | **expo-splash-screen** (config plugin + `preventAutoHideAsync` / `hideAsync`) | ~58.0.10 (pin) | Same "hide after the first render" behavior |
| @capacitor/app | expo-router back handling + `BackHandler` for the Home exit dialog | - | "Minimize" has no RN API; check the default background behavior on Android 12+ in Phase 2, or add a tiny native module |
| @revenuecat/purchases-capacitor 13 | **react-native-purchases** (+ optional react-native-purchases-ui) | 10.14.0 | Needs a dev build (Expo Go only has a mock mode). Same entitlement `pro`, `logIn(users.id)`. API: `configure({ apiKey })`, `logIn(appUserID)`, `logOut()`, `getOfferings()`, `purchasePackage(pkg)`, `restorePurchases()`, `customerInfo.entitlements.active.pro`, `userCancelled` |
| lucide-react | **lucide-react-native** + react-native-svg | 1.14.0 / 15.16.0 (pin) | Same version as the web's `lucide-react` (1.14.0), so the icons and the alias names (for example `BarChart2`) are identical |
| localStorage | **@react-native-async-storage/async-storage** | 2.2.0 (pin) | Same keys and JSON shapes |
| httpOnly cookies | **expo-secure-store** | ~58.0.2 (pin) | Android Keystore-backed storage for the two tokens |
| fetch + `getReader()` | **expo/fetch** (the global `fetch` on Android and iOS in SDK 58) | SDK | Docs show `response.body.getReader()` streaming; Hermes provides `TextDecoder` from SDK 58. AbortController and header access are confirmed in the spike |
| Google Fonts link | **expo-font** + `@expo-google-fonts/bebas-neue`, `dm-sans`, `barlow-condensed` | ~58.0.8 / 0.4.x | Bundled in the app |
| CSS animations / WAAPI / touch handlers | **react-native-reanimated** 4 + **react-native-gesture-handler** 3 | 4.7.1 / ~3.3.0 (pins) | Swipe tabs, sheets, pulses, shimmers |
| Bottom sheets (`useDragDismiss`) | Own `Sheet` component (Modal + gesture-handler + reanimated) that reproduces the 150px threshold, 0.5 px/ms velocity, backdrop fade and snap-back | - | Exact behavior, no extra dependency. `@gorhom/bottom-sheet` 5.2.14 lists Reanimated 4 as a peer, but its docs target Reanimated 3 and Gesture Handler 2, so it stays the fallback |
| `<input type="date">` | **@react-native-community/datetimepicker** | 9.2.1 (pin) | DOB on onboarding and profile |
| `<select>` (Progress exercise) | Own picker sheet (list in a `Sheet`) | - | Matches the app's sheet style |
| `window.confirm` (History delete) | `Alert.alert` | - | Native confirm dialog |
| `navigator.onLine` (coach feedback) | **@react-native-community/netinfo** | 12.0.1 (pin) | |
| Chat keyboard handling | **react-native-keyboard-controller** | 1.22.7 (pin) | Input bar stays above the keyboard |
| CSS gradients / backdrop-filter | **expo-linear-gradient**, **expo-blur**, RN `boxShadow` / `filter` (New Architecture) | pins | Glows, frosted panels, card gradients |

---

## 8. Design tokens -> theme

`global.css` becomes `mobile/src/theme/`. Values are copied exactly.

| File | Content |
|---|---|
| `colors.js` | bg #0a0a0f, surface #12121a, surface2 #1c1c28, border #2a2a3d, accent #e8ff47, accentDim #b8cc1a, text #f0f0f5, textMuted #8888aa, danger #ff4747, success #2ecc71, superset #ff9f43, beginner #2ecc71, intermediate #f39c12, advanced #e74c3c, muscleHover rgba(232,255,71,0.25), muscleActive rgba(232,255,71,0.55), plus repeated literals found in module CSS (#ff6b6b, #ff4d4d, #ff3b30, 3D colors #c0392b / #f5c518 / #e8dcc8) |
| `typography.js` | `display` = Bebas Neue 400, `brand` = Barlow Condensed 700 / 900, `body` = DM Sans 300 / 400 / 500 / 600. On Android each weight is its own family name (for example `DMSans_500Medium`), so styles use `fontFamily` per weight, never `fontWeight`. Letter spacing in `em` is converted to px per font size |
| `spacing.js` | xs 4, sm 8, md 16, lg 24, xl 40, xxl 64 |
| `radii.js` | sm 6, md 12, lg 20 |
| `shadows.js` | card `0 4px 32px rgba(0,0,0,0.5)`, glow `0 0 24px rgba(232,255,71,0.2)`, glowStrong `0 0 80px rgba(232,255,71,0.28)` as RN `boxShadow` strings (New Architecture) |
| `motion.js` | fast 150 ms ease, normal 280 ms ease, slow 520 ms `cubic-bezier(0.16,1,0.3,1)`, plus the named curves used by the swipe and sheets |
| `layout.js` | tabBarHeight 62, navbarHeight 72 + top inset (from `useSafeAreaInsets`) |
| `index.js` | exports `theme` |

CSS features in `client/src` and how they translate:

| Feature (count) | RN approach |
|---|---|
| box-shadow / glow (84), text-shadow (4), filter drop-shadow (47) | `boxShadow` / `filter` (New Architecture) or `textShadow*` props |
| backdrop-filter (25) | `expo-blur` BlurView; translucent fill where blur is too costly |
| linear / radial gradients (24) | `expo-linear-gradient`; radial via Skia or an image |
| @keyframes (68), animation (92), transition (210) | Reanimated (shared values, `withTiming`, `withRepeat`) |
| :hover (160) | Dropped (touch). `:active` (52) -> `Pressable` pressed style |
| @media (25; breakpoints 480 / 600 / 705 / 900 / 920) | Phone layout only: the 600px-and-below styles are the reference |
| position fixed (46) / sticky (2) | Absolute positioning inside the screen, or sticky list headers |
| vh / dvh (10), safe-area env (48) | `useWindowDimensions`, `useSafeAreaInsets` |
| grid (50) | Flexbox rows with wrap |
| uppercase (93), letter-spacing (289) | `textTransform`, px letter spacing |
| Grain noise overlay (`body::after`, SVG turbulence) | A tiled noise PNG at 2.8% opacity, or dropped (Q16) |

---

## 9. Phase 1 spike plan (go / no-go)

Minimal Expo app in `mobile/` (SDK 58, JavaScript), development build on Android.

**1. 3D**
- Copy `ecorche.glb` into `mobile/assets/` (no change to `client/`). Load it with R3F native,
  expo-gl and drei native, with `glb` added to Metro `assetExts`.
- Try Draco first. Fallback order:
  - (a) A decoded copy made with `@gltf-transform/cli` (record the size)
  - (b) Meshopt compression, if its decoder runs on Hermes
  - (c) `react-native-filament`
  - (d) A WebView running the existing three.js scene
- Reproduce the highlight exactly: gold tapped mesh, zoom to the group, lime hover, rotate and zoom.
- Measure load time (mount to first frame) and FPS (idle auto-rotate and while dragging) on the emulator and on a real device if available.
- Go if: it loads in under 3 s on a mid-range device, idle rotation stays at 30 FPS or more, and taps hit the right muscle.

**2. Coach streaming**
- Same request as `CoachPage` through `expo/fetch` against the local server, rendering tokens as they arrive.
- Blocked today by the server buffering (KNOWN_BUGS #2). Spike option without a server change:
  send `Accept-Encoding: identity`.
- Go if: tokens arrive incrementally on Android, and the headers and the 403/429 paths behave like the web.
- Needs a local PRO user and the Anthropic key (Q6, Q7).

**3. Auth**
- Server commit from section 6, then login, refresh (forced by waiting more than 15 minutes or by
  sending an expired token) and logout from the app, with tokens in secure storage.
- Then the web client logs in with cookies against the same local server.
- Go if all of these work and the web cookie flow is unchanged.

### 9a. Phase 1 results (2026-10-17 to 2026-10-19)

All three spikes are **GO**. Device: Ben's Samsung S26+ (SM-S947B, Android 16), development
build, local server and `fitness_app_rn` only.

| Spike | Result | Evidence |
|---|---|---|
| 1. 3D | GO with the decoded GLB | Draco is a no-go (`Property 'Worker' doesn't exist`). The decoded GLB (3.4 MB) renders like the web: first frame 1298 ms, 60 FPS auto-rotating, tap selection maps to the right group. Still to measure: a release build and a mid-range phone |
| 2. Coach streaming | GO after the server fix | `Accept-Encoding: identity`: 28 chunks from 1115 to 2440 ms. Default encoding before the fix: 2 chunks at 2848 and 2877 ms (buffered, KNOWN_BUGS #2). After commit `e2063a4`: 21 chunks from 988 to 1969 ms. `X-Conversation-Id` and `X-Monthly-Message-Count` are readable. 403 `PRO_REQUIRED` arrives as a readable JSON body (12 ms). The 429 path takes the same non-OK branch; it was not triggered (it needs 150 messages in one month) |
| 3. Auth (Bearer) | GO | Server commit `b0fa581`: 27 of 27 checks on the PC, cookie flow unchanged. On the device: login stores both tokens in secure storage; after force-stop and relaunch they are still there and `restoreSession` returns the user; an invalid access token is refreshed once and the request succeeds; three concurrent 401s share one refresh (200, 200, 200); after the natural 15-minute expiry one refresh restores access; logout deletes both tokens, the next call gets 401 and exactly one session-expired event |

Findings that change Phase 2:
- **RTL (confirmed on the device).** On the Hebrew phone every screen renders right-to-left:
  rows and button order are mirrored and text is right-aligned. React Native follows the
  device language unless the app opts out. Fix (Expo docs, Localization guide): install
  `expo-localization` and add its config plugin with `supportsRTL: false`, then prebuild and
  rebuild the APK. Verify on the phone that `I18nManager.isRTL` is false and the layout is LTR.
- **Streaming fix ported?** Commit `e2063a4` is in this copy only. The web and the Capacitor
  app keep the buffered coach until it is ported to the original repo and deployed (Ben's
  call). After deploying, check streaming on production too: Vercel may buffer on its own.
- The web side of the fix was verified at the HTTP level with the browser's exact request
  (cookie login, `Accept-Encoding: gzip, deflate, br, zstd`), not in a real browser.
- Development builds show Expo's floating dev-tools button over the top-left corner. It does
  not exist in release builds.

---

## 10. Phase 3 order (one screen or feature per task)

Phase 2 builds the foundation: navigation, theme, apiClient with refresh, auth screens, session
persistence, app shell. Then:

1. Onboarding
2. Profile (and sign out, delete account)
3. My Workouts list (create, duplicate, delete, templates)
4. Routine detail (editor, reorder, supersets) + exercise picker + config sheets
5. Active workout (regular, supersets, quick mode, rest timers, exit and resume, suggestions) + summary overlay
6. History
7. Progress (charts, heatmap, goals and targets)
8. Home + exercise panel + add-to-workout + start-workout sheet (3D from the spike)
9. Coach (stream, history, ratings) + generate routine
10. Log as done
11. Paywall UI (purchases are wired in Phase 4)

Reason: the training-log core first (most used, least risk), then the 3D and AI screens, which
depend on the spike results and the Bearer change. Phase 4 adds share cards, photo picker, status
bar, splash, icon and RevenueCat.

---

## 11. Risks (ranked)

1. **R1 - Draco on React Native (high). Resolved in the Phase 1 spike (2026-10-17).** Draco
   fails (`Property 'Worker' doesn't exist`). The decoded GLB (3.4 MB) renders at 60 FPS with
   working tap selection. The app ships the decoded model (`npm run model:decode`). Still to
   verify: performance on a mid-range phone and in a release build.
2. **R2 - Coach streaming is already buffered by the server (high, verified mechanism).
   Resolved in this copy by commit `e2063a4` (2026-10-19), still open in the original repo
   until that commit is ported and deployed.** The
   global `compression()` gzips or brotli-compresses `text/event-stream`, and the route never
   flushes. In an isolated test with the same middleware, the whole stream arrived as one chunk.
   React Native (OkHttp) also sends `Accept-Encoding: gzip`, so the RN coach would not stream
   either until the server is fixed.
3. **R3 - Touching production by accident (high impact).** The only native API URL in the repo
   is production, and production CORS accepts requests with no Origin. RevenueCat sandbox
   purchases from a dev build would hit the production webhook and could write `is_pro` to Neon.
   Mitigation: section 3 URL guard; a separate RevenueCat project or app for development (Q14).
4. **R4 - Replacing the Capacitor app on the same listing (high, Phase 5).** Needs the same
   `applicationId`, the same upload key and a higher `versionCode`. Users who update lose their
   cookie session and any in-progress workout stored in WebView localStorage, so they must sign
   in again (Q15).
5. **R5 - SDK 58 is two days old (medium).** Gesture Handler 3 and Reanimated 4 are majors.
   Third-party libraries (reorder list, charts, sheets, R3F native) may lag. Mitigation: verify
   each library on first use; fall back to SDK 57 if a blocker appears early.
6. **R6 - Custom interactions (medium).** The tab swipe, drag-to-dismiss sheets, long-press
   reorder of superset blocks and the 3D-canvas swipe exclusion must feel the same. Native
   pager and gesture-handler composition needs care.
7. **R7 - Share card fidelity (medium).** html2canvas renders CSS; view-shot captures native
   views. Blur, glows, transparent background and fonts need checking on device.
8. **R8 - Paywall store compliance (medium, pre-existing).** The paywall has no Terms or Privacy
   links and no subscription period or auto-renew text. Store reviews usually require them. Keep
   parity, but flag it before Phase 5.
9. **R9 - Timers in the background (medium).** Rest timers count down in JS ticks, and JS timers
   pause when the app is in the background. On a phone, the user locks the screen during rest.
   Parity keeps today's behavior; a timestamp-based timer would be a behavior change (Ben decides).
10. **R10 - Weekly forced sign-in (low-medium).** Refresh tokens are not rotated, so every
    session ends 7 days after login, which feels worse in a native app. Parity keeps it (Q8).
11. **R11 - Porting server commits (low).** The original repo receives other server fixes in
    parallel. Keep the Bearer change in one small commit touching two files.
12. **R12 - Android back / minimize semantics (low).** No RN API for "minimize"; small native
    module if the default behavior differs.

---

## 12. Questions for Ben

1. **SDK:** start on SDK 58 (recommended: newest React Native, Hermes `TextDecoder`, guard
   redirects; dev builds do not need Expo Go) or SDK 57 (more mature libraries)?
2. **Navigation:** OK to use expo-router (recommended) instead of React Navigation directly?
3. **Language:** confirm JavaScript (recommended; same as today).
4. **Builds:** local builds with `npx expo run:android` on this machine (recommended; nothing
   leaves the machine), or EAS cloud builds?
5. **Device:** which Android phone (model) can be used for the 3D spike, or emulator only for now?
6. **Coach streaming bug:** for the spike, may the RN client send `Accept-Encoding: identity`
   (no server change)? And should the real fix (for example
   `Cache-Control: no-cache, no-transform` on the coach route, one small server commit) be
   scheduled, or stay logged only?
7. **Local PRO user:** may I set `comp_pro_expires_at` on one test user in `fitness_app_rn` (a
   local DB write) so the coach and suggestions can be tested? Is the Anthropic usage for a few
   test messages OK?
8. **Bearer details:** OK with the opt-in header `X-Auth-Mode: token`, no cookies in token mode,
   and keeping the 7-day hard expiry for parity?
9. **3D fallback:** if Draco fails, is a larger uncompressed or Meshopt model inside the app OK,
   or do you prefer the WebView approach?
10. **+15 minutes:** the workout duration shown in the summary, History and share cards adds 15
    minutes to the measured time. Is that intentional (keep it), or should the RN app show the
    measured time?
11. **Save Image:** does "SAVE IMAGE" work in the current Android app? In RN it would need gallery
    access (`expo-media-library`), or it can be dropped in favor of the share sheet.
12. **Isolation risks** in `MIGRATION_PROGRESS.md` (1-8): which safeguards to apply? For example:
    delete the stale Capacitor build outputs in this copy; untrack `.claude/settings.local.json`
    and rotate the local Postgres password; add an `rn-migration` rule file under `.claude/rules/`
    that overrides the Neon/main instructions; ignore `mobile/.env*`.
13. **versionCode:** `client/android/app/build.gradle` says `versionCode 1`. What is the highest
    versionCode already uploaded to Play?
14. **RevenueCat:** separate RevenueCat project (or app) for development, so sandbox events never
    reach the production webhook?
15. **Update path:** OK that users who update from the Capacitor app are signed out once and lose
    an unfinished workout?
16. **Visual details:** drop hover effects (touch only) and the grain overlay? Keep everything
    else pixel-faithful?

### 12a. Decisions (Ben, 2026-10-17)

Ben approved Phase 0 and asked to go with every recommendation, "so the app is as professional,
sharp and smooth as possible".

| Q | Decision |
|---|---|
| 1 | Expo SDK 58. Fall back to SDK 57 only if an early blocker appears |
| 2 | expo-router |
| 3 | JavaScript. TypeScript may come later |
| 4 | Local builds (`expo prebuild` + Gradle / `npx expo run:android`), no EAS |
| 5 | Ben's Samsung SM-S947B (wireless adb) for device tests, plus an emulator once one is set up. The phone is a flagship, so it is not a mid-range reference |
| 6 | The streaming spike may send `Accept-Encoding: identity`. The real fix is its own small server commit after the spike, verified on the web too |
| 7 | A local `testPro` user in `fitness_app_rn` with `comp_pro_expires_at`; a few Anthropic test calls are fine |
| 8 | Bearer opt-in via `X-Auth-Mode: token`, no cookies in token mode, 7-day hard expiry kept |
| 9 | Draco fallback order: decoded GLB, then Meshopt, then Filament, then WebView |
| 10 | The +15 minute duration rule is intentional: keep it |
| 11 | Keep "Save Image": save the PNG to the gallery (`expo-media-library`). Check the permission footprint in Phase 4 |
| 12 | Safeguards applied: rule "never run the Capacitor app from this copy"; the allow rules that touched `fitness_app`, the original folder or embedded the Postgres password were removed from `.claude/settings.local.json`; `.claude/rules/rn-migration.md` added. Ben rotates the local Postgres password |
| 13 | Not on Play yet: no versionCode constraint |
| 14 | Separate RevenueCat project (or app) for development (Phase 4) |
| 15 | No store users to migrate |
| 16 | Drop hover effects; keep the grain overlay as a tiled PNG if it costs no frame time; everything else faithful |
| - | During development the app id is `com.benbarshai.atlas.dev` ("Atlas Dev"), set by `app.config.js` (`APP_VARIANT`), so it installs next to the Capacitor Atlas on Ben's phone. Phase 5 switches to `com.benbarshai.atlas` |

---

## Sources

- npm registry, queried 2026-10-17 13:40: `npm view <pkg> version time.modified peerDependencies`, and `expo@58.0.14/bundledNativeModules.json` from unpkg
- Expo SDK version table: https://docs.expo.dev/versions/latest/
- Expo SDK 58 release (2026-10-15): https://expo.dev/changelog/sdk-58
- `expo/fetch`, TextDecoder, Streams: https://docs.expo.dev/versions/latest/sdk/expo/
- Expo Router protected routes: https://docs.expo.dev/router/advanced/protected/
- create-expo-app templates: https://docs.expo.dev/more/create-expo/
- expo-image-picker: https://docs.expo.dev/versions/latest/sdk/imagepicker/
- React Three Fiber installation (React Native): https://r3f.docs.pmnd.rs/getting-started/installation
- RevenueCat Expo installation: https://www.revenuecat.com/docs/getting-started/installation/expo
- @gorhom/bottom-sheet docs: https://gorhom.dev/react-native-bottom-sheet/
- Compression buffering test: `sse_compression_test.mjs` (session scratchpad), using the server's installed express and compression
