# Step 03 - My Workouts, and the shared Sheet, ConfirmSheet and Toast

## Goal
The Workouts tab is the real My Workouts page: list, templates, create, duplicate, delete,
the onboarding banner. Along the way, build the three shared UI pieces every later step uses.

## Read first
- `client/src/pages/MyWorkoutsPage.jsx` and its CSS module, `client/src/hooks/useRoutines.js`,
  `client/src/api/routines.js`, `client/src/hooks/useDragDismiss.js`.
- Checklist 4.8, and in 4.1 "Swipe is ignored ... inside the full-screen exercise picker"
  only as background for how `setSwipeEnabled` is meant to be used.
- Current RN: `src/screens/AppShell.js`, `src/hooks/useTabs.js`, `src/components/TabPager.js`
  (`useIsTabActive`), `src/components/ExitDialog.js` (existing dialog style).

## Build
1. `Sheet` component, ported from `useDragDismiss.js` (plan section 7: own component, no
   bottom-sheet library). Reproduce exactly:
   - drag only from the handle / header area, dismiss past 150 px or above 0.5 px/ms release
     velocity, measured from recent positions like the web;
   - dismiss animation 300 ms with the web's curve and backdrop fade, snap back 400 ms with
     the web's curve;
   - the ~350 ms guard against the tap that opened the sheet;
   - backdrop tap closes, Android back closes the top sheet first;
   - content scrolls inside the sheet without fighting the drag; the keyboard pushes the
     sheet content up (`react-native-keyboard-controller`).
   - Make the threshold a prop like the web (Home's exercise panel uses the same 150).
2. `ConfirmSheet` (the bottom confirm used by Delete) and `Toast` (2.5 s, the web's position
   and look). Both reusable.
3. `src/api/routines.js` and `useRoutines`, ported from the web (all routine calls listed in
   plan section 5 #18-#32, even the ones only steps 04-06 use, so the module is complete).
4. The page per 4.8: header with "New" and "AI Generate", the banner (reads the flag from
   step 01, dismissible), skeletons, error, routine cards with the exact "~X min" formula and
   date format, "..." menu (Duplicate, Delete with ConfirmSheet, Log as done), empty state,
   templates section with "Use", "New Workout" button, create modal (validation, max 150,
   "Creating...", success opens routine detail).
5. Navigation: a card tap and a successful create open `workouts/[id]` (still the
   placeholder until step 04).
6. Stubs (listed in the README): "Start" (step 05), "Log as done" (step 06), "AI Generate"
   (steps 11 and 13). The "Start" button keeps the web's disabled state for 0 items.
7. Remove the onboarding banner stub from step 01.

## Out of scope
Routine detail (04), starting a workout (05), Log as done (06), the generate sheet and paywall
(11, 13).

## Verify on the phone
- `testPro`: empty state (use a throwaway user), create from template, create from the modal
  (empty name, 150 characters, normal), duplicate, delete (cancel and confirm), toasts.
- A throwaway user through onboarding "Build it": banner shows, dismiss works.
- Sheet: slow drag below 150 px snaps back, drag past 150 px closes, a fast short flick
  closes, backdrop tap, Android back, the opening tap does not close it, scrolling inside.
- Server stopped: load error, create error, start error text.
- Switching tabs keeps the list, and the page reloads only where the web reloads.

## Done when
All 4.8 items are ticked except the stubbed actions, and `Sheet`, `ConfirmSheet`, `Toast` and
the routines API are documented in the Done entry as shared pieces.
