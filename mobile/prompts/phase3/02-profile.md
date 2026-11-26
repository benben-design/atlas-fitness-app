# Step 02 - Profile, sign out, delete account

## Goal
The avatar button opens the real Profile screen. The user can edit and save the profile, sign
out and delete the account, exactly as on the web.

## Read first
- `client/src/pages/ProfilePage.jsx` and its CSS module, `client/src/components/AvatarCharacter.jsx`.
- Checklist 4.20.
- `MIGRATION_PROGRESS.md` > Next: the design note on remounting the tab pages when returning
  from Profile or the active workout.
- Current RN: `app/profile.js`, `src/components/AvatarCharacter.js`, the shared profile
  fields and lists from step 01, `src/hooks/useAuth.js` (sign out, KNOWN_BUGS #11).

## Build
1. Profile screen per 4.20: top bar with back, title and Save with spinner; load
   `GET /api/profile` with a spinner; avatar preview; the fields from step 01 (adapt them only
   where Profile looks different on the web, and keep onboarding unchanged).
2. Save: the same range rules as the web (height only 50-300 cm, weight only 0-600 kg), update
   the cached user so the top bar avatar and red dot change at once, go back, error text.
3. Sign Out to the sign-in screen (KNOWN_BUGS #11 is ported as is).
4. Delete Account dialog: warning, password field, "Permanently Delete" disabled until a
   password is typed, Cancel, cannot be closed while deleting, success signs out, server
   error shown.
5. Remount on return: when the user comes back from Profile, the tab pages mount fresh, as
   the web does (it unmounts the whole tab layout). Build it as a reusable mechanism, because
   the active workout (step 05) needs the same, and Coach (step 12) depends on it for its
   fresh chat. Keep the selected tab.

## Out of scope
The avatar component itself is already ported; change it only if Profile shows a difference.

## Verify on the phone
- With `testPro`: open Profile from every tab and come back to the same tab. Change every
  field, both unit toggles, a value outside the save range (it must be dropped like on the
  web), save, and check the top bar and the database.
- Clear the gender and check the red dot comes back.
- Server stopped: load error and save error.
- Delete account with a throwaway user: wrong password (error), Cancel, then success. Check
  the user is gone from `fitness_app_rn`.
- Android back on Profile and inside the delete dialog.

## Done when
All 4.20 items are ticked and the remount mechanism is in place and documented for steps 05
and 12.
