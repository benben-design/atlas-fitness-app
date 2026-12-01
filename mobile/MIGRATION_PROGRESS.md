# Atlas RN migration - progress

Start of every session: read this file and `MIGRATION_PLAN.md`, check `git log`, then continue
from **Next**.

---

## Environment

Set up on 2026-10-17. This copy is isolated so the React Native work can never touch production
(Neon) or the original project's local database.

| Item | Value |
|---|---|
| Folder | `Desktop\Ben's Learning\My Projects\Fitness-app - Copy` (the original is `...\My Projects\fitness-app`) |
| Branch | `29-11-2026_native-5` since 2026-11-29, created from `28-11-2026_native-4` at `4ca9568` (Ben's request). native-4 was created on 2026-11-28 from `19-10-2026_native-3` at `c0b2285`, and pushed on 2026-11-29. native-3 was created on 2026-10-19 from `18-10-2026_native-2` at `c823ab5`. native-2 was created on 2026-10-18 from `17-10-2026_native-1` at `a6664fc`. native-1 was created from `18-08-2026_play-launch-3` at `fbb6643`. Renamed on 2026-11-07 (Ben's request) from `rn-migration-3`, `rn-migration-2` and `rn-migration`; entries below keep the old names. The newest branch in the series is the current one. Only native-4 is pushed so far |
| Database | `fitness_app_rn` on local PostgreSQL 15.4 (`localhost:5432`), a full copy of `fitness_app` made with `createdb -T` |
| Server config | `server/.env`: only `DB_NAME` changed (`fitness_app` -> `fitness_app_rn`). The file is gitignored and untracked |
| Postgres tools | `C:\Program Files\PostgreSQL\15\bin` (on PATH). A PostgreSQL 18 server also runs on port 5433. This project does not use it |
| Android MCP | `@mobilenext/mobile-mcp` 1.0.11 (pinned), added 2026-10-17 with `claude mcp add mobile-mcp -s local -e MOBILEMCP_DISABLE_TELEMETRY=1 -- npx -y @mobilenext/mobile-mcp@1.0.11`. Local scope: stored in `~/.claude.json` for this folder only, not in git. Uses adb from `%LOCALAPPDATA%\Android\Sdk\platform-tools`. Device seen: Samsung SM-S947B over wireless debugging. Remove with `claude mcp remove mobile-mcp -s local` |
| Android toolchain | Android Studio installed; SDK at `%LOCALAPPDATA%\Android\Sdk`; no emulator (AVD) created yet; `java` on PATH is 1.8, so builds use Android Studio's JBR 21 (`C:/Program Files/Android/Android Studio/jbr`) |
| Android build fixes (2026-10-17) | This folder's path breaks native (C++) builds three ways. Fixed without touching the project location: (1) **long paths** - SDK CMake **3.31.6** (ships ninja 1.12.1) instead of the default 3.22.1, installed with the Android CLI (`cmdline-tools;latest` was installed for that); (2) **space in the SDK path** ("Ben Bar-Shai"), which the NDK does not support - junction **`C:\AndroidSdk`** points to the real SDK and is used as `sdk.dir`; (3) **apostrophe** ("Ben's Learning") breaks linker response files - config plugin `mobile/plugins/withWindowsNativeBuildFixes.js` adds `--rsp-quoting=windows` on Windows only. `sdk.dir` / `cmake.dir` live in the untracked `mobile/android.local.properties`, which prebuild copies into `android/`. Remove the junction with `rmdir C:\AndroidSdk` (this does not delete the SDK) |
| Android build commands | From `mobile/`: `npx expo prebuild --platform android --no-install`. Then from `mobile/android/`, with `JAVA_HOME=<Android Studio>/jbr` and `ANDROID_HOME=C:/AndroidSdk`: `./gradlew.bat assembleDebug -PreactNativeArchitectures=arm64-v8a`. The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. `android/` is generated (Continuous Native Generation) and not in git |
| Phone connection | USB with a **data** cable (since 2026-10-19). A "slow charging" notice on the phone plus no Samsung device in Windows means the cable only charges. Then: `adb reverse tcp:3001 tcp:3001` and `adb reverse tcp:8081 tcp:8081` (lost on every disconnect: re-run them), `EXPO_PUBLIC_API_URL=http://localhost:3001` in `mobile/.env.local`, and open the app with `adb shell am start -a android.intent.action.VIEW -d "exp+atlas://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" com.benbarshai.atlas.dev`. Nothing is exposed on the network. Once, mid-test, the phone dropped its ADB interface (Windows kept only MTP and modem); turning USB debugging off and on and re-plugging fixed it. Wireless debugging: adb found no service on Wi-Fi `TP-LINK_07B4` (no mDNS answers), so USB was used. Give every adb call a timeout: without a device, `adb logcat` waits forever |

### Rules

- Never set or use DATABASE_URL in this copy. Never connect to Neon.
- Only fitness_app_rn is used by this copy. Migrations, if ever needed, run only against it and
  only after Ben approves.
- The original project and this copy use the same ports (3001, 5173). Never run both at the same
  time. Always start the server via `npm run dev` or `npm run dev:server` (both free the ports
  first). After any EADDRINUSE error, treat every result from that run as invalid and re-run.
- After any .env change, fully restart the server.
- Android MCP: never tap, type or launch anything in the installed **Atlas** app
  (`com.benbarshai.atlas`, the Capacitor build). It talks to the production API. Interact only
  with the development app. Take phone screenshots only when the current task needs them, and
  only after checking that Atlas Dev is the foreground app. It is Ben's personal phone: on
  2026-10-17 one capture caught another app while Ben was using the phone. It was deleted
  immediately, and the check is now mandatory.
- Never build, sync or run the Capacitor app from this copy (`client/android`, `npx cap ...`,
  `npm run build` / `npm run preview` in `client/`). Its bundled API URL is production.
- Ben, 2026-11-26, for the rest of Phase 3: no direct database writes, even when the SQL
  mirrors an API call (a stuck test user is reported to Ben); no Neon or Vercel tools in
  this copy unless Ben asks for it in that session.
- Bugs (Ben, 2026-11-29): every bug found along the way is fixed in the RN app and logged,
  visible or not; `client/` stays untouched as the behavior reference. Each fix is marked
  "RN only" in `KNOWN_BUGS.md` (Decisions has the details).
- These rules are also in `.claude/rules/rn-migration.md`, so every session loads them
  automatically. That file overrides conflicting instructions in the other rule files.

### Checks (2026-10-17)

| # | Check | Result |
|---|---|---|
| 1 | Location | Pass. The working folder is the copy. The original exists as a separate folder. Neither is a symlink or junction. `.git` is a standalone directory, not a worktree of the original. `server/.env` has a single hardlink |
| 2 | Branch | Pass. `rn-migration` created. The working tree was clean before and after |
| 3a | No DATABASE_URL line in `server/.env` | Pass. No line mentions it, active or commented |
| 3b | No DATABASE_URL in the environment | Pass. It is not set in the Process, User, Machine or Git Bash environment. No `DB_*` or `PG*` variables exist either (they would override `server/.env`) |
| 3c | `DB_HOST` is localhost | Pass |
| 4 | Create `fitness_app_rn` | Pass. No Atlas server was running (ports 3001 and 5173 free) and `createdb -T fitness_app fitness_app_rn` succeeded on the first try. The password was passed only through PGPASSWORD, per command. All 13 tables have identical row counts, and `fitness_app` was unchanged |
| 5 | Point the copy at the new DB | Pass. Only `DB_NAME` changed (11 keys before and after). `server/.env` is still gitignored and untracked |
| 6a | `npm run db:status` | Pass. The target is `postgres@localhost/fitness_app_rn (local)`, up to date: 19 applied, 0 pending. Database-side check: `pg_stat_database` sessions +1 on `fitness_app_rn`, +0 on `fitness_app` |
| 6b | Server health and DB target | Pass. `/api/health` returned HTTP 200. The :3001 listener was this copy's nodemon. Its only Postgres connection, matched by client port in `pg_stat_activity`, was to `fitness_app_rn`. Live connections were 0 on `fitness_app` and 1 on `fitness_app_rn`. No EADDRINUSE. The server was then stopped and port 3001 was free |
| 6c | `users` row count | Pass. 7 in `fitness_app`, 7 in `fitness_app_rn` |
| - | Isolation audit (extra) | Pass for the commands above. Four independent read-only agents audited code paths, environment sources and copy fidelity, and one acted as a skeptic. They confirmed that `npm run dev`, `dev:server`, `db:status` and `db:migrate` can only reach `fitness_app_rn` on localhost. Columns, indexes, constraints, triggers, functions, sequences, extensions, the migration ledger and database attributes are identical. Open risks are listed below |

`/api/health` does not report the database name. To prove the server's target, read
`pg_stat_activity` while the server is running, by client port or by `datname`.

### Open risks from the isolation audit

Status 2026-10-17, after Ben's decision Q12:
- 1: mitigated by a rule (no build outputs were deleted).
- 2: the password is gone from the working file but stays in git history. **Ben rotates the
  local Postgres password.**
- 3: done. The 6 allow rules that touched `fitness_app`, the original folder or embedded the
  password were removed.
- 4 and 5: mitigated by rules.
- 6: handled by the API URL guard (plan section 3).
- 7: mitigated by the auto-loaded `.claude/rules/rn-migration.md`.
- 8: handled by `mobile/.gitignore` when the app is created.

1. **High - production-wired client artifacts.** `client/.env.production` (tracked) points at
   the production API. Stale build outputs in this copy already embed it: `client/dist/`,
   `client/android/app/src/main/assets/public/`, and a debug APK and a release AAB under
   `client/android/app/build/`. Running the Capacitor app from this copy (Android Studio Run,
   `npx cap sync/run android`, `npm run build`) reads and writes production data through the API.
2. **Medium - committed secret.** `.claude/settings.local.json` is tracked and contains the local
   Postgres superuser password (equal to `DB_PASSWORD`). It came in with commit `3fd2325` and is
   on 49 remote branches of a public GitHub repo. Recommended: rotate the local `postgres`
   password (then update both projects' `server/.env`), untrack the file and gitignore it.
3. **Medium - pre-approved commands.** The same file pre-approves `psql` against `fitness_app`
   (including running the original's `migration_subgroups.sql`), Read of the whole original
   project, a copy into it, and broad `powershell -File` / `python3 -c` rules.
4. **Medium - shared ports.** `npm run dev:client` does not free ports first and Vite has no
   `strictPort`. If the original's API is running, the copy's UI silently proxies into it
   (`fitness_app`).
5. **Medium - shared GitHub remote.** Pushing `rn-migration` may create Vercel preview
   deployments; `cpm` merges to `main`, which deploys production.
6. **Medium (future) - RN API URL.** The RN dev build must point at the local server
   (`10.0.2.2:3001` on the emulator or a LAN IP on a device), never at the production URL. React
   Native sends no Origin header, and production CORS accepts that.
7. **Low.** If `DB_NAME` is missing or the server starts from a folder other than `server/`,
   `pool.js` and `migrate.js` fall back to database `fitness_app`. That fails today because no
   password is available. A shell-level `DB_*` would override `server/.env` while `db:status`
   still prints the `.env` label. The copy uses the `postgres` superuser, so isolation is
   configuration-only. The auto-loaded `.claude/rules/*` still describe Neon and `main`
   workflows; in this copy, the rules above take precedence. The Vercel CLI is logged in.
8. **Low.** `.gitignore` does not cover `.env` files under `mobile/`.

---

## Status

### Done
- Environment setup (above).
- Phase 0, inventory and plan (2026-10-17): `MIGRATION_PLAN.md` covers the parity checklist (all
  pages, sheets and features), the API inventory (49 calls with server auth), the Bearer design,
  the library mapping with versions verified on npm and in the official docs, the theme plan,
  the Phase 1 spike plan, the Phase 3 order, ranked risks and questions. `KNOWN_BUGS.md` lists 10
  existing bugs, logged and not fixed. The most important is #2: the server buffers the coach
  SSE stream.

- Phase 0 approved by Ben (2026-10-17). All recommendations accepted: see `MIGRATION_PLAN.md`
  section 12a. Isolation safeguards applied (see the risk status above).

- Phase 1, step 1 (2026-10-17): minimal Expo app in `mobile/`, **running on Ben's phone**:
  - Setup: SDK 58, JavaScript, expo-router (`main: expo-router/entry`), `expo-dev-client`,
    `app.config.js` variants (Atlas Dev `com.benbarshai.atlas.dev` by default; Atlas
    `com.benbarshai.atlas` only with `APP_VARIANT=production`), and the Windows build plugin.
  - Checks before the device: `expo-doctor` passed 20/20, `expo config` shows both variants as
    intended, and the debug APK builds (arm64-v8a).
  - Verified on the device:
    - Installed as a separate app next to the Capacitor Atlas, whose `lastUpdateTime` did not
      change.
    - Metro reached over `adb reverse tcp:8081 tcp:8081`; the bundle loaded (1270 modules).
    - The "ATLAS DEV" screen renders with a light status bar on the dark background.
    - No red screen. The JS log only shows `Running "main"`.
  - Run loop (updated in step 2): `adb reverse` does not carry traffic over wireless adb, so
    Metro runs in LAN mode:
    1. `npx expo start --dev-client` in `mobile/`.
    2. Open the app with
       `adb shell am start -a android.intent.action.VIEW -d "exp+atlas://expo-development-client/?url=http%3A%2F%2F10.0.0.20%3A8081" com.benbarshai.atlas.dev`
       (PC LAN IP 10.0.0.20).
    3. Go to a route with `adb shell am start -a android.intent.action.VIEW -d "atlas-dev://<route>" com.benbarshai.atlas.dev`.
  - Use the adb at the real SDK path
    (`%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`, the same one the MCP uses). Running it
    through the `C:\AndroidSdk` junction as well made the adb server restart and drop the phone.
  - Rebuild the APK only after native changes. JS changes reload through Metro.
- Phase 1, step 2 (2026-10-17): **3D spike: GO with a decoded model.**
  - **Draco: no-go.** The web's Draco GLB fails in React Native with
    `ReferenceError: Property 'Worker' doesn't exist`, because three's DRACOLoader needs Web
    Workers. Confirms risk R1.
  - **Decoded GLB: works.**
    - The file is `assets/models/ecorche-plain.glb`, 3.4 MB versus 703 KB with Draco, 237
      meshes. It is generated reproducibly by `npm run model:decode` (gltf-transform), from the
      web model.
    - Rendered with React Three Fiber 9 (native) and expo-gl. The look matches the web: same
      colors, lights, camera and idle auto-rotation.
  - Measured on Ben's Samsung SM-S947B in a **development** build (JS dev mode; release will
    be faster). The phone is a flagship, so it is not a mid-range reference.
    - **First frame 1298 ms** after opening the screen.
    - **60 FPS** steady while auto-rotating, about 119 FPS when still (120 Hz screen).
    - About 637 MB total PSS in the dev build. Re-measure in a release build.
  - **Tap selection works:** tapping the abdomen selected `Rectus_Abdominis`, mapped to group
    `abs`. The mesh turned gold and the rotation stopped, as on the web.
  - Fixes made along the way:
    - `metro.config.js` resolves every `three` import to its ES module build. The CommonJS
      build calls Node's `process.emitWarning` and crashed with "undefined is not a function".
      This also keeps a single three instance.
    - `expo-keep-awake` keeps the screen on in development builds while the app is open.
  - Still to build in Phase 3 (Home), with no blocker found:
    - Drag to rotate and pinch to zoom: OrbitControls / CameraControls are not part of drei
      native, so these will use gesture-handler.
    - Camera zoom-to-group animation.
    - The hover/press label.
    - The panel's mini preview.
  - Spike code: `app/spike-3d.js` (throwaway), `src/data/muscleMeshes.js` (copied unchanged
    from the web, 74 mesh mappings).
- 2026-10-18: work continues on branch `rn-migration-2` (Ben's request; commit `f449213`).
- Phase 1, step 3, PC side (2026-10-18):
  - Local server started with `npm run dev:server` (no EADDRINUSE). Its only Postgres
    connection, matched by client port in `pg_stat_activity`, was to `fitness_app_rn`.
  - Local test user created through the API: `testPro`, `testpro@atlas.test`, id
    `d0b52c6b-dfd2-4eaf-b613-92eb51b30b9d`. The password exists only in `mobile/.env.local`
    (gitignored). Before the grant, `/api/coach/chat` returned 403 `PRO_REQUIRED`. Then
    `comp_pro_expires_at` was set to 90 days ahead (2027-01-16). `fitness_app_rn` now has 8 users.
  - KNOWN_BUGS #2 confirmed end to end with real coach calls: with `gzip, deflate, br` the
    server answered `br`, and the headers plus the whole reply arrived as one chunk after
    3044 ms; with `identity` the reply arrived in 32 chunks from 1243 to 2718 ms.
  - `expo/fetch` source (SDK 58, Android): it shares React Native's cookie jar, defaults to
    `credentials: 'include'`, and adds `Accept-Encoding: zstd, br, gzip` unless the caller
    sets the header. So without the server fix the RN coach would not stream either.
  - Spike screen `app/spike-coach.js` (deep-link driven, measures chunk and token times).
    It compiles through Metro. **Not run on the device yet** (the phone was not connected).
- Phase 1, step 4, server (2026-10-18): commit `b0fa581` "Server: accept Bearer tokens next to
  cookies (opt-in X-Auth-Mode: token)", two files, as in plan section 6. Verified against the
  local server with 27 of 27 checks (cookie flow unchanged; token mode login, Bearer routes
  including a PRO route, `/me`, refresh, refresh cookie ignored in token mode, bad tokens,
  Bearer over cookie precedence, register and account deletion with Bearer). The throwaway
  account from that check was deleted (verified in the DB). Checked at the HTTP level with
  the same requests the web client sends; no browser was available in this session.
- Phase 1, step 4, app side (2026-10-18), written and compiled, **not run on the device yet**:
  - `expo-secure-store` ~58.0.2 with its config plugin (`faceIDPermission: false`; it excludes
    the stored tokens from Android backup, which could not be decrypted on another device).
  - `src/lib/config.js` (API URL; a development build throws at startup on a `vercel.app` URL),
    `src/lib/tokens.js` (secure storage plus an in-memory access token),
    `src/lib/apiClient.js` (`apiFetch`: Bearer + `X-Auth-Mode: token`, `credentials: 'omit'`,
    one shared refresh for concurrent 401s, then one retry; session-expired listeners;
    `noSessionExpiry`), `src/api/auth.js` (`signIn`, `signUp`, `restoreSession`, `signOut`).
    One deliberate difference from the web: when the server rejects a refresh (401) the
    stored tokens are deleted, mirroring the server clearing both cookies; a network error
    keeps them.
  - Spike screen `app/spike-auth.js` (actions: status, login, me, restore, invalidate, burst,
    logout). `app/spike-coach.js` now signs in with token mode and streams through `apiFetch`.
  - New debug APK built with the module (`BUILD SUCCESSFUL in 4m 6s`, 86.2 MB). Not installed
    yet. `expo prebuild` regenerated `android/` (it clears the folder when dependencies change).
  - `mobile/.env.example` documents the keys of the gitignored `mobile/.env.local`.
- 2026-10-19: work continues on branch `rn-migration-3` (Ben's request; commit `e44998d`).
- Phase 1, steps 3-4 on the device (2026-10-19). **Phase 1 is complete: all spikes are GO**
  (report: `MIGRATION_PLAN.md` section 9a).
  - Setup: phone over USB (see Environment). The new APK was installed on Atlas Dev only; the
    Capacitor Atlas `lastUpdateTime` stayed 2026-10-17 17:49:48. Server started with
    `npm run dev:server` (no EADDRINUSE); its only Postgres connection (client port 57523) was
    to `fitness_app_rn`, with 0 connections on `fitness_app`. Metro with `--clear`.
  - Every test was started by a deep link (no taps), after checking that Atlas Dev was in
    front and the phone unlocked. Results come from the JS log (`adb logcat -s ReactNativeJS`).

  | Test | Result |
  |---|---|
  | 1. Coach, `identity` | Pass: 28 chunks, 27 tokens, first at 1115 ms, last at 2440 ms, `[DONE]`, `X-Conversation-Id` and `X-Monthly-Message-Count` present. A screenshot confirmed the reply renders |
  | 2. Coach, default encoding, before the fix | Bug reproduced: headers only at 2843 ms, then 2 chunks at 2848 and 2877 ms |
  | 3. 403 | Pass: grant moved one day into the past, sign-in reported `is_pro_effective=false`, chat returned `403 {"error":"PRO_REQUIRED"}` in 12 ms. Grant restored to exactly 2027-01-16 15:18:01.885607 |
  | Streaming fix | Commit `e2063a4` (`Cache-Control: no-cache, no-transform` on the coach route). PC, web path (cookie login, `Accept-Encoding: gzip, deflate, br, zstd`): no Content-Encoding, 34 chunks from 861 to 2370 ms. Device, default encoding: 21 chunks from 988 to 1969 ms. `/api/exercises` is still compressed (`br`) |
  | 4. Auth | `login`: both tokens stored, access token valid 15 min. `status`: same. Force-stop (process gone) and relaunch (new PID): tokens still stored, `restoreSession` returned `testPro`. `invalidate` + `me`: one refresh, 200, new token. `burst`: 200, 200, 200 with exactly one refresh. Natural expiry (`me` at 11:27:30, the token from the burst refresh at about 11:12): "expired 1 min ago", one refresh, 200, new token valid 15 min. `logout` + `me`: both tokens deleted, 401, exactly one session-expired event, no refresh attempt |

  - Found: on the Hebrew phone the app renders right-to-left (plan section 9a has the fix).
  - Anthropic calls this session: 4 (3 on the device, 1 from the PC). `testPro` has 6 coach
    messages this month.
- 2026-11-07: Ben renamed the branches to `17-10-2026_native-1`, `18-10-2026_native-2` and
  `19-10-2026_native-3` (see Environment > Branch) and approved Phase 2.
- Phase 2 (foundation). Written on 2026-10-19 by a session that left it uncommitted and
  unrecorded (the plan above still said "wait for approval"). Reviewed against the web code
  and verified on 2026-11-07:
  - Native batch, all through `npx expo install`: `expo-localization` (plugin with
    `supportsRTL: false`), `expo-font` (fonts embedded at build time by the config plugin:
    DM Sans 300/400/500/600, Bebas Neue 400, Barlow Condensed 700/900, exactly the weights
    the web loads), `expo-splash-screen`, gesture-handler 3, reanimated 4 + worklets, svg +
    `lucide-react-native` 1.14.0 (the web's `lucide-react` is 1.14.0 too, so the icons are
    identical), AsyncStorage, keyboard-controller, netinfo, datetimepicker, blur,
    linear-gradient. Local native module `modules/atlas-app`: `exitApp` (`finish()`) and
    `minimizeApp` (`moveTaskToBack(true)`), the same Android calls `@capacitor/app` makes.
  - Theme tokens (`src/theme/`), `GrainOverlay` (tile from `scripts/make-grain.mjs`),
    `LoadingScreen` (the "ATLAS" text glow is an image rendered by Chrome,
    `scripts/make-glow.mjs`, because Android clips large text shadows), `ErrorBoundary`
    ("Reload App" = `reloadAppAsync`), `PressableScale`, `lib/cssGradient.js`.
  - `useAuth` port; `lib/storage.js` (the web's synchronous localStorage, served from a
    memory copy of AsyncStorage that is loaded behind the loading screen);
    `lib/revenuecat.js` stub (purchases unsupported until Phase 4, which is the web's state
    without an API key).
  - Root stack (`app/_layout.js`) with `Stack.Protected` guards, the loading screen until the
    session and storage are loaded, and the splash hidden on the first render.
  - Sign in / sign up (`src/screens/AuthScreen.js`).
  - Tab shell (`src/screens/AppShell.js`): `TabPager`, `TopBar` + `TabBar`
    (`components/Navbar.js`), Android back, `ExitDialog`, placeholder pages.
  - **Deviation from plan section 7:** the tab pager is a custom Reanimated + Gesture Handler
    pager, not `expo-router/js-top-tabs` + pager-view, so the swipe follows the web's exact
    rules (5 px direction lock, 30% or 0.3 px/ms after 20 px, x0.3 rubber band, 120-320 ms
    snap with the web's curve). pager-view and react-native-tab-view are not installed.
  - Review fixes (2026-11-07):
    1. `LoadingScreen`: removed a leftover debug background (translucent red) on the glow.
    2. `ExitDialog`: title in bold. On the web it is an `<h2>`, which Chrome draws in
       synthetic bold.
    3. `AuthScreen`: empty fields use 14px, the web's `::placeholder` size; typed text
       stays 15px.
    4. `signOut` now calls `POST /api/auth/logout` first, as the web does, and does not catch
       a network error (new KNOWN_BUGS #11, ported as is).
    5. `TabPager`: a touch stops a running snap where it is, as the web's `touchstart` does
       (new KNOWN_BUGS #12, ported as is).
    6. Android back minimizes the app on sign in, onboarding and the active workout
       (`hooks/useMinimizeOnBack.js`). Before, it was left to Android's default, which
       closes the app on Android 11 and older.
    7. `.gitignore`: Gradle outputs of `modules/*/android`.
    8. `.env.local` / `.env.example`: the test user keys lost the `EXPO_PUBLIC_` prefix.
       Development bundles carry every `EXPO_PUBLIC_` variable, so the test password was in
       the JS bundle. Nothing in the app reads these keys.
    9. `GrainOverlay` comment corrected.
  - Checks on the PC (2026-11-07): `expo-doctor` passes every check except one: 17 packages
    have newer SDK 58 patch releases (for example react-native 0.88.1, expo 58.0.23). A Metro
    export of the Android bundle compiles, with every image asset resolved. No em or en dash
    in the migration files. Clean `expo prebuild --clean` + `assembleDebug`: **BUILD
    SUCCESSFUL in 4m 16s**, 95.6 MB arm64 APK. The generated manifest has
    `supportsRtl="false"`, `enableOnBackInvokedCallback="false"` (so `BackHandler` gets the
    back press), the 7 font files and `com.benbarshai.atlas.dev`.
  - **Device check (2026-11-07): all passed.** Phone now on Android 17 (SDK 37), he-IL,
    1080x2340 at 450 dpi (384 x 832 dp). APK from the clean build installed on Atlas Dev only
    (Capacitor Atlas `lastUpdateTime` stayed 2026-10-17 17:49:48 all session). Every
    screenshot and input was gated by a check that the focused window belongs to Atlas Dev
    and the phone is awake and unlocked.

    | Check | Result |
    |---|---|
    | Signed out launch | Sign in screen. **LTR on the Hebrew phone.** All three fonts render |
    | Loading screen (preview route) | Logo glow, "ATLAS" with the glow image aligned behind the letters, shimmer bar. The debug red box is gone |
    | Error screen (preview route) | Logo (the black square corners are in the web's PNG too), "SOMETHING WENT WRONG", "Reload App" restarts the JS app and lands on sign in |
    | Sign in validation | Empty submit: the web's email and password messages with red underlines. Sign-up mode: username "a" and mismatched passwords give the web's messages; the toggle clears every field and error |
    | Wrong password | "Invalid email or password." under the form. Keyboard Enter moves email -> password -> submit |
    | Sign in as `testPro` | Home tab; PRO badge, "TESTPRO", male avatar on lime, red dot (no gender) |
    | Tabs | Taps move the indicator; swipe left/right switches; rubber band at Workouts and at Coach; swipes on the top bar and the tab bar do not move the pages; logo -> Home |
    | KNOWN_BUGS #12 | Reproduced: a tap about 150 ms after a tab tap froze the pages between Home and Workouts |
    | Back | History -> Home; Home -> LEAVING?; back closes it; STAY closes it; LEAVE finishes the activity (process stays, as with `finish()`); the next launch shows Home with no dialog (React mounts a fresh tree) |
    | Cold start | Force-stop on History, relaunch: session restored from secure storage, opens on Home |
    | Profile | Avatar -> Profile placeholder; back returns to the same tab (Progress); Sign Out -> sign in, both tokens deleted |
    | Minimize | Back on sign in (with text typed), on onboarding and on the active workout: app in the background, task and process kept; reopened with the state intact |
    | Onboarding guard | A throwaway sign-up (`guardtest`) landed on onboarding. Deleted through `DELETE /api/auth/account` (200); `users` back to 8. A cold start with its stale tokens: refresh 401, tokens cleared, sign in |
    | Routine detail | `atlas-dev://workouts/1` opens it full screen; back returns to the tabs |

    Not verified by eye: the 260 ms slide of the sign-up fields and the splash-to-loading
    handover (a screenshot over Wi-Fi takes longer than the animations). Both follow the
    code. The "Please wait..." label and the session-expired event during use were not
    triggered in this check (the event was verified in the Phase 1 auth spike).
  - Test artifacts, not app behavior: Expo's floating dev tools button (dev builds only) can
    sit over the avatar; drag it away before tapping there. Keys injected with
    `adb shell input keyevent` take Android out of touch mode, so it draws a gray focus box on
    a focusable label; one ordinary tap removes it (measured: 52 -> 14 brightness). Typing
    on the on-screen keyboard never shows it.
- SDK 58 patch updates (2026-11-07): 17 packages to the versions Expo now expects (expo
  58.0.23, react-native 0.88.1, expo-router 58.0.30, react-native-screens 4.30.1,
  react-native-safe-area-context 5.11.1, and the expo-* modules). `expo-doctor` 20/20.
  `npm audit`: 5 moderate (28 on 2026-10-18, 21 of them high). Clean prebuild +
  `assembleDebug`: BUILD SUCCESSFUL in 7m 7s. On the device: launch restored the session
  through one refresh (the access token had expired naturally), Home with the top bar,
  swipe to History, back to Home, LEAVING? with STAY, Profile and back; no JS errors or
  warnings.
  - `npx expo install` exits with code 1 after a successful install, only because it cannot
    add the optional `expo-asset` config plugin to the dynamic `app.config.js`. The plugin
    is not needed (without options it does nothing), so it is not added.
- 2026-11-07, environment notes:
  - Windows: stopping a background `npx expo start` task leaves Metro's node process
    running on 8081, still serving its old cache. Find it with
    `Get-NetTCPConnection -LocalPort 8081`, check its command line, then stop it by PID.
  - `client/android/gradle/wrapper/gradle-wrapper.properties` had been changed (Gradle 8.14.3
    -> 9.7.1), apparently by Android Studio opening the Capacitor project from this copy
    (08:56). Restored with `git checkout` (Ben's approval). Open Capacitor projects only from
    the original folder.
  - Port checks: `netstat ... | grep` does not show listeners reliably in this shell, and
    PowerShell's `Get-NetTCPConnection` prints an empty State for a listening socket. Check a
    port by owner instead: `Get-NetTCPConnection -LocalPort 3001` (any state) plus
    `curl http://localhost:3001/api/health`, and prove the DB target in `pg_stat_activity`.
  - Ben may already have `npm run dev` running in this copy (server 3001 + web client 5173).
    Then do not start a second server: `predev:server` would kill his and the runs collide.

- Phase 3 step 01, Onboarding (2026-11-26). **Done; device check passed on the emulator
  2026-11-28** (the phone was not connected on 2026-11-26; Ben asked to commit and move on,
  and to run the device check first when a device connects). Parity items 4.3 and the 4.1
  guard item are ticked.
  - Built:
    - `src/screens/OnboardingScreen.js`: the whole wizard from `OnboardingPage.jsx`
      (welcome, birthday with the under-14 gate, goal / experience / equipment cards with the
      200 ms flash, profile, generate, generating). Step logic copied line for line.
    - `src/components/ProfileFields.js` (shared with Profile, step 02): `FieldSection`,
      `AvatarColorPicker`, `GenderPills`, `DateField`, `NumberInput`, `UnitToggle`,
      `InputRow`, `FtInInputs`. Controlled; the screen owns values and conversions, as on
      the web.
    - `src/data/onboarding.js` (GOALS, EXPERIENCE, EQUIPMENT, GENDERS, AVATAR_COLORS,
      PLAN_CONFIGS, PROGRESS_STEPS), `src/lib/units.js` (copied), `src/lib/age.js`
      (`ageFromDob`, `MIN_RECOMMENDED_AGE`, the web's UTC `max` date), `src/lib/stub.js`
      (the shared stub helper), `src/lib/tabRequest.js`.
    - Navigation: `app/onboarding.js` ports `OnboardingRoute` (an onboarded user is sent to
      My Workouts with `requestTab('workouts')` + `router.dismissTo('/')`); the onboarding
      route is now guarded by `signedIn` only (`app/_layout.js`), so it stays mounted when
      `markOnboardingComplete` flips and redirects itself, as on the web. `AppShell.js`:
      the `?tab=` effect is replaced by the tab request (delivered every time, even the
      same tab twice), the web's `AppStart` rule (module flag: the first visit in a JS run
      opens Home), and `locationState` in the tabs context (the web's `location.state`,
      cleared by any user tab change). Render stays pure; the flag and the parked request
      are committed in a layout effect. Dev-only hook `globalThis.__atlasRequestTab` for
      on-device checks.
  - Packages: none added. First use of `@react-native-community/datetimepicker` 9.2.1 and
    `expo-blur` 58.0.5 (both in the APK since Phase 2); their R5 check is part of the device
    check.
  - Web check (headless Chrome over CDP against the local server, 384 x 832; the Chrome
    extension was not connected), two throwaway users, both deleted through
    `DELETE /api/auth/account` (200):
    - "Build it" timeline: "Building your program..." at 42 ms, `/` (Home) at 126 ms,
      `/workouts` with `{"newPlan":true}` at 1721 ms, banner never shown. "I'll start
      empty": `/` at 48 ms and stays. Logged as KNOWN_BUGS #13 and ported as is.
    - Computed styles matched the port: headings Bebas 700 (synthetic bold) 41.6 / 39.52 /
      0.832 px; gate title 32 px 700, card padding 26 / 22 / 22; card subtitle and arrow in
      the system font (inside a `<button>` with no font-family), card 70 px with 14 / 16
      padding; field label 700 (renders as DM Sans 600) with line-height 17.6; placeholder
      `#8888aa` on the wide inputs and Chrome's default `#757575` on ft / in.
    - Conversions: kg -> lbs does not convert the typed value (70 stays 70, saved as
      31.75 kg); 180 cm -> 5 ft 11 in -> 180.3 cm. Request bodies recorded for comparison:
      `PUT /api/profile` and `PUT /api/onboarding` (`generate_plan` true / false).
    - A third throwaway user from a failed first run was left behind (its random password
      was not kept) and was deleted with SQL. Ben ruled on 2026-11-26: no direct database
      writes in Phase 3, even mirroring an API call; a stuck test user is reported to Ben.
      The test script now keeps cleanup in a `finally`. `users` is back to 8.
  - Disagreements between the checklist / design notes and the web code (code wins):
    - "Build it" ends on My Workouts only after Home has shown for about 1.6 s, and the
      banner never appears (KNOWN_BUGS #13). The Phase 3 design note asked for no Home
      flash; the web does show Home.
    - An onboarded user opening onboarding lands on My Workouts only when the tab screen was
      already visited in this JS run; on a fresh start AppStart opens Home (4.1 says
      "-> My Workouts").
    - The kg / lbs toggle does not convert the weight (the step file said "with
      conversion"); cm / ft does.
  - Small deviations (invisible or platform):
    - Date field: Android Chrome's date input, as far as can be reproduced: blank when
      empty, the date in the phone's short numeric format, the system date dialog with
      Chrome's buttons Clear / Cancel / Set (Clear and Set in English, Cancel from the
      system). The border is lime while the dialog is open; whether Chrome keeps the focus
      border after the dialog closes is not verified.
    - Bottom padding adds the safe-area inset. Age gate blur: `expo-blur`
      (`dimezisBlurViewSdk31Plus`, intensity 32, tint dark) under the 0.74 dim layer, to be
      compared on the device. TalkBack sees only the gate while it is open; headings have
      the header role.
    - Tapping a unit toggle or gender pill keeps the keyboard open
      (`keyboardShouldPersistTaps="handled"`, as AuthScreen); on Android Chrome a button tap
      closes it.
    - Strings with en / em dashes use `\u2013` / `\u2014` escapes (no dash characters in
      files); a script confirmed the data module is deep-equal to the web's.
  - Review: an independent read-only review agent checked strings, logic, styles and the
    navigation. No crash-level issue. Applied: render-pure AppShell initial route (a
    discarded transition render could drop a parked request), "Set" on the date dialog,
    150 ms transitions on the error borders and the avatar ring, accessibility roles.
  - Checks before the phone: Metro export of the Android bundle compiles (twice, after the
    review fixes); no package changes, so `expo-doctor` was not re-run; no em or en dash in
    the touched files; `tabRequest` semantics unit-checked in Node.
  - Device check (pending): both endings with throwaway users made in the app (deleted
    through the API), birthday empty / under 14 with both choices / normal date, the date
    dialog and its Clear, profile errors and both unit toggles both ways, Skip, network
    failure on the generate step (stop the server), Android back on every step and on the
    gate, `atlas-dev://onboarding` as an onboarded user (fresh start and after visiting
    the tabs), the same tab requested twice (`__atlasRequestTab` from the debugger), the
    blur, a read-only DB check of the saved profile and routines, and side by side
    screenshots against the web ones.
  - Device check, 2026-11-28, on the **emulator** (`atlas_s26`, Android 16, x86_64; Ben's
    phone was not connected). Three throwaway users: `dc01a...` made in the app and deleted
    through the app's Delete Account (step 02), `dc01b...` made in the app and `dc01c...`
    registered through the API, both deleted through `DELETE /api/auth/account` (200).
    `users` back to 8, no `dc01%` users left.

    | Check | Result |
    |---|---|
    | Sign up in the app -> welcome "Hey, {username}." | Pass |
    | Birthday empty -> "Please enter your date of birth." | Pass |
    | Date dialog: future days disabled, CLEAR empties the field, SET; border lime while open (red while the error shows) | Pass |
    | Today (age 0) -> gate with blur; "I'll come back later" closes it and keeps the date; "Continue anyway" -> step 2 | Pass |
    | 2000-11-28 -> step 2 with no gate | Pass |
    | DOB in the database right after Continue (read-only check) | Pass |
    | Card flash (lime ring) caught in a capture, then the next step | Pass (200 ms follows the code) |
    | Profile step: three errors; 70 kg stays 70 on kg / lbs (as the web); 180 cm -> 5 ft 11 in -> 180.3; values saved | Pass |
    | Skip for now -> generate, nothing saved | Pass |
    | Generate cards: intermediate PPL 5 x 5 3 min, beginner Full Body 3 x 15 45s | Pass |
    | Server stopped -> "Something went wrong. Please try again." on generate | Pass |
    | Build it -> My Workouts, `[stub] ... banner (newPlan) - step 03` logged, 3 routines (intermediate and advanced) | Pass |
    | Build it in a JS run where the tabs were already visited -> "Building your program..." then My Workouts, no Home in between | Pass (the AppStart rule, as the web) |
    | I'll start empty -> Home and stays, no routines | Pass |
    | Android back on welcome, birthday, gate open, a choice step, profile -> app to the background, same step on return | Pass |
    | `atlas-dev://onboarding` onboarded: after visiting tabs -> My Workouts; fresh start -> Home | Pass |
    | Access token expired (15 min) -> one refresh on launch, session kept | Pass |
    | `__atlasRequestTab` twice from the debugger | Not run (no debugger session); `tabRequest` stays unit-checked in Node |
    | Side by side with the web | Compared against the web code and the 2026-11-26 web measurements, not new web screenshots |

  - Finding, fixed in its own commit: picking another avatar color threw a red
    `[Reanimated] Invalid color value: "rgba(255, 255, 255, 3.552713678800501e-16)"`. The
    ring color was a template string, and near 0 the eased value prints in exponent form.
    `ProfileFields.js` now uses `interpolateColor` (same linear alpha). Six color changes
    after a full reload: no error. Affects onboarding and Profile.
  - Short round on Ben's phone (Samsung SM-S947B, wireless debugging, 2026-11-28), steps 01
    and 02 together, one throwaway user deleted through the app afterwards:

    | Check | Result |
    |---|---|
    | Sign in -> onboarding intro -> 5 steps | Pass |
    | Birthday in the system date dialog (Hebrew locale labels, Clear / Set as on the web) | Pass after the fix below |
    | Five avatar color changes (the `interpolateColor` fix on a real device) | Pass, no error |
    | Missing height -> "Please enter your height." | Pass |
    | Female, #00e676, 70 kg, 175 cm saved; "Build it" -> My Workouts with one routine | Pass |
    | Profile loads female and 15.01.1969; color change + Save recolors the top bar avatar | Pass |
    | Delete Account with the password -> sign in; user gone | Pass |

  - Finding, fixed in its own commit: **no date before 1970 could be picked.** With only
    `maximumDate`, `@react-native-community/datetimepicker` 9.2.1 uses 0 as the minimum in
    its date-changed listener (`Common.minDateWithTimeZone`), so it moved every earlier date
    to 1970-01-01 (picking 1965 saved 01.01.1970). The web's `<input type="date" max>` has no
    such limit. `DateField` now always passes `minimumDate` 1900-01-01 (the picker's own
    default lower bound). After the fix, 15.01.1969 was picked and saved. Affects onboarding
    and Profile. The emulator round missed it because it only used dates after 1970.
  - Also seen on the phone, ported as-is: after onboarding the top bar shows the male
    avatar although female was saved (KNOWN_BUGS #15, same on the web).
  - Note for step 03: My Workouts must read `locationState?.newPlan` only in a `useState`
    initializer at mount (as the web does), never reactively, or the banner would appear
    and break parity.

- Phase 3 step 02, Profile (2026-11-26). **Done; device check passed on the emulator
  2026-11-28.** All parity items 4.20 are ticked.
  - Built:
    - `src/screens/ProfileScreen.js` (route `app/profile.js`): the port of `ProfilePage.jsx`.
      Top bar (back with the accent :active fill, "My Profile", Save with brightness and
      disabled states and the dark spinner), load with the dark spinner, avatar preview
      (`AvatarCharacter` unchanged, username, PRO badge on `is_pro_effective`, gender label
      or "No gender set"), avatar color, gender, date of birth, body weight (kg / lbs with
      1-decimal conversion), height (cm or ft + in), error text, Sign Out, Delete Account
      dialog (password, "Permanently Delete" disabled until typed, Cancel, no closing
      while deleting, backdrop closes otherwise). Logic copied line for line.
    - `src/components/ProfileFields.js`: a `variant` prop ('onboarding' default, 'profile')
      carries the two pages' different looks (surface-2 fields, Bebas number inputs with a
      DM Sans placeholder while empty, the 0.1 / 0.12 lime tints, 2px 0.4 ring, the prime
      marks on ft / in, 64px small inputs). Onboarding renders as before.
    - Remount mechanism for screens that the web renders outside AppLayout:
      `src/lib/tabLayout.js` + `src/hooks/useOutsideTabLayout.js`. While such a screen is
      mounted, `AppShell` unmounts its content (pager, pages, top bar, tab bar, exit dialog,
      swipe re-enabled); when it closes, the content mounts fresh under a new key on the
      same tab, with the same `locationState` (the web restores the history entry's state
      on navigate(-1)). Profile uses it now; the active workout (step 05) adds one line,
      `useOutsideTabLayout()`; Coach (step 12) gets its fresh chat from it. The routine
      detail must not use it (the web keeps the tabs mounted under it).
  - Packages: none.
  - Web check (headless Chrome over CDP, local server, 384 x 832, a throwaway user
    registered and prepared through the API and deleted through the app's own Delete
    Account flow; `users` back to 8). All computed styles matched the port: title 20 / 700 /
    20 / 1.2; username 20 with line-height 32; label 10 / 700 / 16; pill 12.48 with 0.7488
    spacing; unit button tint 0.12 and padding 12; number input Bebas 18 / 0.72 on #1c1c28;
    placeholder DM Sans 14 muted at opacity 0.5; small input 64px Bebas 17 with Chrome's
    #757575 placeholder; prime marks DM Sans 18 / 18; date DM Sans 14.08; Sign Out margin
    16; Delete Account margin 4; password field and Cancel in the system font; dialog title
    22 / 700 / 24.2; "Permanently Delete" disabled at opacity 0.5 until a password is typed.
    Behavior: 80 kg -> 176.4 lbs -> 80; 180 cm -> 5 ft 11 in -> 180; a 20 cm height is not
    sent; a wrong password shows "Incorrect password." (401: one refresh and one retry, as
    authFetch does); Cancel closes; success lands on sign in.
  - Disagreement between the step file and the web code (code wins): clearing the gender
    and saving does not bring the red dot back. Save sends no `gender` when it is null, and
    `patchUser` keeps the old one (`gender ?? user?.gender`), so both the server and the
    cached user keep it (verified on the web). Logged as KNOWN_BUGS #14.
  - Small deviations: Android back always goes back (the web's handler does `navigate(-1)`
    on /profile even with the delete dialog open, also while deleting); sign out and the
    successful delete reach sign in through the auth guard instead of `navigate('/signin')`;
    the delete dialog's 4px backdrop blur is `expo-blur` (intensity 16); the dialog moves
    above the keyboard (`KeyboardAvoidingView`), as the resized WebView does; a network
    error while deleting shows the platform's fetch error text (Chrome: "Failed to fetch").
  - Review: an independent read-only review agent checked strings, logic, styles, the
    remount mechanism and library usage. Applied: the delete dialog keeps its 24px padding
    with and without the keyboard (keyboard-controller's avoiding view replaced the bottom
    padding); AppShell subscribes to the outside-layout count in a layout effect and reads
    it once right away (no remount key needed: the early return drops the whole tree); the
    back icon color cross-fades with the fill; the avatar ring is a bordered view, because
    Reanimated gives an animated boxShadow at least 1px of blur on Android (this also
    changes the onboarding ring, step 01); text conditionals use ternaries; disabled
    states are announced to TalkBack.
  - Checks before the phone: Metro export of the Android bundle compiles; no package
    changes; no em or en dash in the touched files.
  - Device check (pending): open Profile from every tab and come back to the same tab with
    fresh pages; every field and both unit toggles both ways; an out-of-range value
    dropped; save, then the top bar avatar and the database (read-only); clear the gender
    (red dot stays away, as on the web); server stopped: load and save errors; delete with
    a throwaway user (wrong password, Cancel, success, user gone from `fitness_app_rn`);
    Android back on Profile and in the dialog; blur look; side by side with the web
    screenshots.
  - Device check, 2026-11-28, on the **emulator** (same session as step 01, user
    `dc01a...`):

    | Check | Result |
    |---|---|
    | Profile from all five tabs, back returns to the same tab | Pass (fresh pages follow the code; the tabs are still placeholders) |
    | Loaded values; height shown rounded (180.3 -> 180, `Math.round` as the web) | Pass |
    | kg / lbs 70 -> 154.3 -> 70; cm / ft 180 -> 5 ft 11 in -> 180; prime marks | Pass |
    | Height 20 cm not sent; weight 75 and color saved; top bar avatar recolors at once | Pass |
    | Gender cleared by a second tap -> "No gender set"; after save the database keeps `male`, no red dot | Pass (KNOWN_BUGS #14, as the web) |
    | Server stopped: Save -> "Failed to save"; load -> empty form, no message | Pass (the web's empty catch) |
    | Delete dialog: blur, keyboard opens, dialog above it, "Permanently Delete" disabled while empty | Pass |
    | Wrong password -> "Incorrect password."; Cancel closes | Pass |
    | Android back with the dialog open: first closes the keyboard, then leaves Profile | Pass (the documented deviation) |
    | Delete with the right password -> sign in; user and its routines gone | Pass |
    | Sign Out -> sign in | Pass |
    | Female / "other" avatar and the PRO badge on this screen | Pass: female PNG, "DC" initials, PRO badge here and in the top bar. PRO came from a temporary `comp_pro_expires_at` on a throwaway user (Ben's approval, 2026-11-28), reset to NULL and the user deleted through the API |

- Phase 3 step 03, My Workouts + shared Sheet / ConfirmSheet / Toast (2026-11-28, branch
  `28-11-2026_native-4`). **Done; checked on Ben's phone 2026-11-28.**
  - Built:
    - `src/screens/MyWorkoutsScreen.js`: the Workouts tab (MyWorkoutsPage.jsx at phone
      width): header with "New" and "AI Generate", the new-plan banner (read once at mount,
      as the web's `useState(!!location.state?.newPlan)`), 3 skeleton cards, the load error,
      routine cards (name and description on one line, "N exercises", "~X min", Start and
      "..."), the card menu (Log as done / Duplicate / Delete), "New Workout", the empty
      state, templates ("Start with a template" or "Templates", "Use"), the create modal
      (blurred backdrop, 150 max, "Give your workout a name", "Creating…") and the toast.
      Replaces the My Workouts placeholder in `AppShell.js`.
    - Shared pieces (README "Who builds what"):
      - `src/components/Sheet.js` + `SheetDragZone`: useDragDismiss.js ported into a
        Modal (the web portals these sheets above the top bar and tab bar). Mount it while
        open. Drag only from `SheetDragZone`, downwards; dismiss past `threshold` (default
        150) or above 0.5 px/ms (newest position against the third newest of the last 5);
        dismiss 300 ms cubic-bezier(0.4, 0, 1, 1) + backdrop 300 ms ease, then onClose;
        snap back 400 ms cubic-bezier(0.25, 1, 0.5, 1); backdrop `1 - dy / 200` while
        dragging; drag zone and backdrop ignore touches for 400 ms after mount. Entrance
        duration / curve, backdrop color and fade are props (the web's sheets differ:
        260 / 300 / 320 ms, backdrop 180 / 200 ms). Android back closes it; it rises above
        the keyboard. Backdrop blur is not built yet: added when the first blurred sheet is
        ported. No step 03 screen uses it, so `src/dev/SheetBench.js` is its test bench, opened
        with `atlas-dev://dev-sheet`. `app/dev-sheet.js` loads it through
        `__DEV__ ? require(...) : <Redirect href="/" />` and `_layout.js` declares the route only
        under `__DEV__`. Checked in the exported bundles: the release `.hbc` has no trace of the
        bench (only the route name, which redirects home); the dev bundle has it.
      - `src/components/ConfirmSheet.js`: the web's bottom confirm (DeleteConfirmSheet):
        overlay 200 ms fade, sheet 280 ms slide, handle, title, text, danger button, plain
        Cancel (system font, as the web's unstyled `<button>`). It fills the box its parent
        gives it.
      - `src/components/Toast.js` + `src/hooks/useToast.js`: the page toast (pill, 12 dp
        above the tab bar, wraps within 24 dp margins, fades up over 200 ms) and the web's
        `showToast` (2.5 s, a new timer per call, none cleared).
      - `src/api/routines.js` (all 15 routine calls, plan section 5 #18-#32) and
        `src/hooks/useRoutines.js`, both line for line from the web.
    - Onboarding: the step 01 banner stub is removed (`requestTab` already passes the flag).
    - Theme: `modalBackdrop`, `dangerBorder`, `accentDashed`, `accentLine`, `bannerBg`,
      `bannerBorder`.
  - Packages: none.
  - Web check (headless Chrome over CDP against the local server, 384 x 832, throwaway
    users registered through the API and deleted through `DELETE /api/auth/account`):
    every size and position of the header, cards, menu, templates, modal, confirm sheet and
    toast was measured and matched on the phone within about 1 dp. Findings:
    - The modal, the confirm sheet, the toast and the menu backdrop are `position: fixed`
      inside the tab pane, whose `will-change: translate` makes it their containing block:
      they sit under the top bar and the tab bar (the tab bar hides most of the sheet's
      "Cancel") and, with the page scrolled, they move up with the content. Ported as is
      with a "pane layer" at the top of the scroll content (KNOWN_BUGS #16).
    - Network errors leave Create on "Creating…", Start on "···" and "Use" disabled, with
      no toast (KNOWN_BUGS #17). Ported as is; the rejection is only swallowed.
    - The card's last-updated date is `display: none` at 600 px and below (code over the
      checklist).
    - The web's `margin-top: 8px` on "New Workout" collapses into the card's bottom margin;
      RN margins add up, so the RN button has none (first phone check showed 16 dp).
  - Deviations (small, invisible): the open card menu is drawn in the page's scroll content
    at its button's measured position (the web draws it inside the card); with the keyboard
    open, the RN tab bar stays under the keyboard while the web's would sit on top of it
    (the modal itself is placed on the keyboard as on the web). The modal's lift comes from
    React Native's keyboard events (`useKeyboardCover`): keyboard-controller's
    KeyboardAvoidingView did not lift it inside the scroll content.
  - Finding while building: `StyleSheet.absoluteFillObject` no longer exists in React Native
    0.88 (spreading it adds nothing). Use `StyleSheet.absoluteFill`.
  - Phone results (Ben's SM-S947B, wireless debugging, throwaway user through onboarding
    "Build it"):

    | Check | Result |
    |---|---|
    | "Build it" -> My Workouts with the routine, no banner (KNOWN_BUGS #13) | Pass |
    | Profile and back -> page mounts fresh, banner shows; "×" dismisses | Pass |
    | Card: 5 exercises "~35 min"; 0 exercises: no duration, Start disabled | Pass |
    | Menu position; Duplicate toast; Delete sheet Cancel and Delete; deleted toast | Pass |
    | "Log as done" dimmed and inert at 0 exercises | Pass |
    | Create: empty error, 160 typed -> 150, error clears, create opens the detail placeholder, back -> first in list | Pass |
    | Template "Use" opens the detail placeholder; back keeps the scroll position | Pass |
    | Start / Log as done / AI Generate call their stubs (after a successful load) | Pass |
    | Server stopped: Duplicate no toast, Start "···", Create "Creating…", "Use" disabled, load error after a remount; no JS warning | Pass |
    | Scrolled page: confirm sheet high behind the top bar, as on the web | Pass |
    | Android back with the sheet open -> Home; back on Workouts the sheet is still open, no reload | Pass |
    | Empty state + "Start with a template" (all routines deleted through the API) | Pass: positions within 0.7 dp of Chrome |
    | Sheet test bench: 400 ms guard against the opening tap | Pass |
    | Sheet test bench: 107 dp slow drag snaps back; 213 dp slow drag closes; 53 dp flick in 60 ms closes; backdrop tap; Android back closes only the sheet; list scrolls inside, header stays; keyboard lifts the sheet (input 80 dp above it, the sheet's bottom padding) | Pass |

- KNOWN_BUGS #13-#17 fixed in RN only (2026-11-29, branch `28-11-2026_native-4`), under Ben's
  new bug rule (Decisions). **Done; checked on Ben's phone 2026-11-29.** What each fix does is
  in `KNOWN_BUGS.md`, "Fixed in RN only".
  - Built:
    - `src/components/TabOverlay.js` (new): `<TabOverlay tabKey>` in a page hands its layers
      to `<TabOverlayHost>`, drawn in `AppShell` after the top bar and tab bar, through a tiny
      store (only the host re-renders). A page's layers are hidden while another tab shows
      and dropped when it unmounts. `AppShell` now wraps the pager and both bars in the
      `BlurTargetView` (`useTabs().blurTarget`), so a blurred backdrop covers the bars too.
    - `MyWorkoutsScreen.js`: menu, menu backdrop, confirm sheet, create modal and toast moved
      into `<TabOverlay tabKey="workouts">`; the menu is placed from `measureInWindow`; the
      pane layer and the page's own `BlurTargetView` are gone. Every action catches network
      errors and shows the server-failure text (#17).
    - `OnboardingScreen.js` (`finalize`, `saveProfile`), `tabRequest.js` (`skipAppStart`),
      `AppShell.js` (`honoursRequest`), `app/onboarding.js` (keeps a pending request),
      `ProfileScreen.js` (`loadedGender`, sends `gender: null`).
  - Server: none. `PUT /api/profile` already accepts `gender: null` (`gender !== undefined`,
    then null or an allowed value).
  - Dev bundle compiled through Metro (14.2 MB, no errors) before the phone round.
  - Phone results (Ben's SM-S947B, wireless debugging, throwaway user registered through the
    API, deleted through `DELETE /api/auth/account` at the end; "no server" = the
    `adb reverse` for 3001 removed, then restored):

    | Check | Result |
    |---|---|
    | #13 "Build it": "Building your program..." stays on screen, then My Workouts with the banner, no Home in between | Pass |
    | #15 Female chosen in onboarding: top bar shows the female avatar and no red dot at once | Pass |
    | #16 Page scrolled, "..." menu opens under its button; tapping the top bar avatar only closes the menu | Pass |
    | #16 Delete sheet while scrolled: at the bottom over the tab bar, "Cancel" fully visible, top bar dimmed | Pass |
    | #16 Duplicate toast while scrolled: 12 dp above the tab bar | Pass |
    | #16 Create modal: blur and dim cover the top bar; modal above the keyboard | Pass |
    | #17 No server: Create -> button back to "Create", "Failed to create workout" in the modal | Pass |
    | #17 No server: Start -> "Could not start workout", button back to "Start" | Pass |
    | #17 No server: Duplicate / Log as done / Delete -> "Could not duplicate" / "Could not load workout" / "Could not delete" | Pass |
    | #17 No server: template "Use" -> "Could not create from template"; a second "Use" works again (new toast) | Pass |
    | #17 No JS warnings or unhandled rejections in the log | Pass |
    | #14 Profile: tap Female again, Save -> server `gender: null`, red dot in the top bar, Profile reopens with "No gender set" | Pass |

  - Found while checking: KNOWN_BUGS #18 (top bar and tab bar show the content through them,
    RN only). A/B on the phone: not the new `BlurTargetView`, not the bar's `boxShadow`.
  - Unchanged and still at parity: returning from Profile to My Workouts shows the banner
    again (the tab keeps its location state, as the web's history entry does); the create
    modal keeps the web's bottom padding (safe area + 32) with the keyboard open.
  - Phone settings: the saved "originals" file held 600000 / 0 (left over from an earlier
    session); restored to Ben's real values 30000 / 0.

- KNOWN_BUGS #11, #12 fixed in RN only and #18 closed as not a bug (2026-11-29, branch
  `29-11-2026_native-5`). **Done; checked on Ben's phone 2026-11-29.**
  - #18, root cause: there was none. Pixel measurements show both bars exactly as opaque as
    their backgrounds (top bar 0.98: lime title under it ~(18, 19, 18) vs expected
    (14, 15, 16); tab bar 0.96: lime "USE" ~(22, 23, 18) vs (19, 20, 17); the rest is the 2.8%
    grain). The web uses the same values at phone width. The report came from an enlarged
    screenshot. No code change.
  - #11: `api/auth.js` `signOut` clears the tokens first and sends `/logout` without waiting
    (failure ignored); `useAuth.signOut` never throws and always clears the user.
  - #12: `TabPager.js` resumes the stopped snap in `onFinalize` when the touch never became a
    swipe (`dragging` flag from `onActivate`).
  - Phone results (throwaway user registered and onboarded through the API, deleted from the
    app; "no server" = `adb reverse` for 3001 removed):

    | Check | Result |
    |---|---|
    | #12 method check with the old `TabPager`: tap Coach, page tap 120 ms later | Reproduced 2 of 3: stuck on History ("inactive"), off-centre |
    | #12 same with the fix, 5 times | Pass 5 of 5: Coach, centred |
    | #12 vertical swipe 120 ms after tapping Workouts, 3 times | Pass 3 of 3: My Workouts, aligned |
    | #12 normal horizontal swipe Home -> History still switches | Pass |
    | #11 no server: Profile > Sign Out -> sign-in, no warning or unhandled rejection | Pass |
    | #11 relaunch with the server back -> still on sign-in (tokens really cleared) | Pass |
    | #11 Delete account -> sign-in; login with that user fails afterwards; log clean | Pass |
  - Not reproducible on the phone: losing the network between a successful DELETE and the
    sign-out. The code path is the same `signOut`, which no longer waits for the network.

- Step 04 - routine detail, exercise picker, config sheets (2026-11-29 to 2026-12-01, branches
  `29-11-2026_native-5`, `30-11-2026_native-6` and `01-12-2026_native-7`). **Done; every 4.9
  and 4.10 item checked on Ben's phone (round A-K, 2026-11-30 to 2026-12-01).**
  - Built (`83b5b69`): `src/screens/WorkoutDetailScreen.js` (the detail is a pane in the tab
    screen, `AppShell.js`; `app/workouts/[id].js` is only its deep link), `src/lib/routineDetail.js`
    (the pane's route store), `src/components/ExercisePicker.js`, `ExerciseConfigSheet.js`,
    `SupersetConfigSheet.js`, `ExerciseDetailSheet.js`, `ConfigInputs.js`, `Spinner.js`,
    `src/api/exercises.js`, `src/hooks/useExercises.js`, `useShimmer.js`, `src/data/grips.js`.
    Reorder uses `react-native-reorderable-list` 0.18.3 (long press 500 ms, fails past 8 px; a
    superset block is one list cell). `src/dev/ReorderBench.js` (`atlas-dev://dev-reorder`, dev
    only) is the R5 bench for it.
  - Server (own commits): `dfed8c5` (item PUT writes present fields as sent, null clears;
    KNOWN_BUGS #19) and `14b1002` (routines ownership checks; #20, security).
  - Bugs fixed in RN only on 2026-11-29: #1, #3 (payload), #21-#28.
  - Parity review (2026-11-30, two read-only review agents, then each claim checked in the
    code): every item of plan 4.9 and 4.10 matches the web, and every documented RN-only fix is
    in place. Found and fixed in RN only: #29-#37 (RIR NaN, the #23 sync side effects, a failed
    superset reported as saved, the unchecked grouping answer, the #27 reload racing writes in
    flight, partial SETS failures, commas in weights, a rename lost when leaving with the
    keyboard up, an uncleared timer). Dev bundle compiled through Metro (14.7 MB, no errors).
  - Open, for the phone round: every 4.9 and 4.10 item on the device (drag feel and
    auto-scroll above all), the #29-#37 fixes, #36 (tap "← MY WORKOUTS" while renaming with
    the keyboard up), and one review point that only the phone can settle: with a weight field
    focused, do the config sheets (superset sheet 70% high, exercise sheet min 67%) keep their
    header and ✕ on screen above the keyboard?
  - Phone round (2026-11-30, in progress; Claude taps, Ben reviews): prep (unit back to kg)
    and A1-A4 pass. A3 found KNOWN_BUGS #38 (title lost its last word: synthetic bold on
    Bebas Neue), fixed in RN only and checked on the phone; the title is now one line with an
    ellipsis (Ben). Other Bebas styles that also set fontWeight, left unchanged until the
    clipping shows there (the My Workouts card name was seen whole): ConfirmSheet `title`,
    ErrorBoundary `title` (600), ExerciseConfigSheet `sheetTitle`, ExerciseDetailSheet `title`,
    ExercisePicker `title` and `detailName`, ExitDialog `title`, MyWorkoutsScreen `title`,
    `cardName`, `sectionTitle`, `templateName` and `modalTitle`, OnboardingScreen `heading`
    and `gateTitle`, ProfileScreen `pageTitle` and `deleteTitle` (all 700 unless noted).
    B (Ben) and C-D (Claude over adb, 2026-11-30) pass. Open question C1 failed and became
    KNOWN_BUGS #39 (fixed in `Sheet.js`); C1 and C2 pass after it. Two Decisions came out of
    the round (picker keyboard, exercise detail sheet height). D ran in a fresh picker session
    (the app was relaunched), so item 18 was checked with an exercise added in that session
    and item 23 shows "Your superset was saved automatically." (web logic: `added` is per
    picker session). Not caught over adb, for a manual look: the picker's brief "Adding…",
    and the detail sheet's loading spinner (the cached load is too fast to show it); both
    are now in J (52a, 53a, and 53b added 2026-12-01: a 2 s delay proxy with the server off,
    so the picker's "Adding…" and the row's "…" stay up, then fail, and nothing is saved).
    E-G (Claude over adb, 2026-12-01, `01-12-2026_native-7`) pass. Bench had been edited
    before E (3×8 · 80.5 KG · 90S, notes "pause"), so 26 was read from that state and 30-31
    were re-run from it ("Saving…", green "✓ Saved" for 4 frames at 5 fps, then "Save";
    emptied SETS stays empty, summary falls back to 3). The dragged row is 0.4 opacity, as
    on the web, so the START button shows through it near the list top (not a bug).
    Auto-scroll (38) needs a finger-like drag: adb jumps of 100 px did not start it, 15 px
    steps did. With a field focused, the fields below it are under the keyboard, so a tap
    there goes to the keyboard (seen in 30 and 39; not an app bug).
    H: 41 passes (the card shows "QA 04 B" a moment after leaving, no skeleton). 42 cannot
    happen on the phone: the keyboard covers the tab bar, and the detail pane is not a swipe
    tab (same as the web, where `/workouts/:id` is not in the swipe order); #36 is covered by
    41. I (lbs, #28) passes: 177.5 LBS, 225 LBS kept after reopening, 102.1 KG back in kg.
    J with 3001 unreachable (adb reverse removed): 45-53 pass, including 52a (item without
    description, sheet hugs its content). The phone disconnected during 53a (2026-12-01,
    ~15:00); the rest ran the same day after reconnecting.
    The jump to the Coach tab seen just before the disconnect is explained, not an app bug
    (KNOWN_BUGS Notes): logcat shows a real finger touch at 14:57:53 (no injected motion, no
    adbd request), while every adb tap logs both; it landed on the Coach tab, which closes
    the detail as any tab change does. Not reproduced in 4 attempts on the detail: taps at
    the right and bottom edges and just above the tab bar, horizontal swipes from both
    edges, a lifted row dragged onto the Coach tab and released there, a sideways drag
    ended by CANCEL, and the original back-and-open sequence through the delay proxy.
    53a passes: the spinner holds a fixed area for the 2 s, and the sheet's handle, title
    and ✕ sit at the same place loading and loaded (no jump at all for Barbell Row). 53b
    passes: the config sheet's button spinner for 2.25 s, then the sheet closes and the row
    is "+" again; "Add Superset" spinner for 2.25 s, then "Could not save changes" and the
    picker keeps superset mode with both checked (#31). The picker's own "Adding…" sits under
    the open superset sheet for the whole wait and clears as the sheet closes: the same
    order as the web (`ExercisePicker.jsx:147-150`), so it is never seen on its own; item
    22's "Adding… for a moment" described it wrongly. 54 passes: "QA 04 C", 7 exercises,
    same order, block SETS 4 / REST 75s, nothing from J saved. Delay proxy stopped and 3001
    back to the real server after J.
    K passes: DISSOLVE leaves three rows with "· 60S REST", and the Back Squat editor shows
    SETS 4 (the block's) and REST 60 (#23); X on Lateral Raise removes it at once, "6
    EXERCISES", and the My Workouts card shows "6 exercises" (#27).
    The round plan is `mobile/dev/phone-round-04.md` (Hebrew, 42 marked N/A) and the 2 s
    delay proxy for J 53a / 53b is `mobile/dev/delay-proxy.mjs` (usage in its header).
    `mobile/dev/` is dev-only: nothing there is imported, so Metro never bundles it.
### Open stubs

Entry points whose feature comes in a later step. Each calls `stub()` (`src/lib/stub.js`),
which only logs `[stub] <feature> - <step>` in development.

| Entry point | Where | Added in | Removed in |
|---|---|---|---|
| My Workouts "Start" -> active workout (after the routine loads) | `MyWorkoutsScreen.js` `handleStart` | 03 | 05 |
| My Workouts menu "Log as done" -> Log-as-Done sheet (after the routine loads) | `MyWorkoutsScreen.js` `handleLogAsDone` | 03 | 06 |
| My Workouts "AI Generate" -> generate sheet (PRO) / paywall "Workout Generator" | `MyWorkoutsScreen.js` header | 03 | 11 and 13 |
| Routine detail "START WORKOUT" -> active workout (payload carries `superset_groups`, #3) | `WorkoutDetailScreen.js` `handleStart` | 04 | 05 |

### Next
- **Next, once Ben says go: step 05 (active workout)** on `01-12-2026_native-7`. Step 04 is
  done (2026-12-01). Step 05 removes the two "START WORKOUT" / "Start" stubs above and checks
  KNOWN_BUGS #3 (superset rest in the session) and #4 on the device.
- Pushing (Ben, 2026-11-29): native branches may be pushed when Ben asks (`cp`). He accepts
  the Vercel preview builds a push starts for them (no `vercel.json` disables them). Still
  never merge into `main` unless he asks. `28-11-2026_native-4` was pushed on 2026-11-29.
- `client/android/gradle/wrapper/gradle-wrapper.properties` was changed by Android Studio on
  2026-11-29 (Gradle 8.14.3-all -> 9.7.1-bin); reverted to HEAD the same day on Ben's
  request. If Android Studio opens `client/android` again, revert it the same way.
- Emulator notes (2026-11-28): `atlas_s26` (Android 16, x86_64) needs an x86_64 debug APK
  (`./gradlew.bat assembleDebug -PreactNativeArchitectures=x86_64`, about 9 minutes; the
  arm64 APK in `android/app/build/outputs` was replaced by it). `adb reverse` rules drop when
  adb reconnects: re-add them before each action. After force-stop + deep-link launches the
  emulator once kept the app window hidden (black screen, taps dropped, an ANR); a cold boot
  (`emulator -avd atlas_s26 -no-snapshot-load`) cleared it. After a cold boot, dismiss the
  lock screen and turn off Gboard stylus handwriting
  (`settings put secure stylus_handwriting_enabled 0`), or `input text` is swallowed; move
  between form fields with Enter, not taps, because the keyboard shifts the layout.
- Device helpers (2026-11-07): `source mobile/scripts/device/dev.sh` in Git Bash gives `shot`,
  `tap`, `swipe`, `key`, `text`, `type_secret` (types a `.env.local` value without printing
  it), `open_dev`, `jslog`, `strips` / `tabshot` (cropped strips of a screenshot) and
  `awake_on` / `awake_off` (keep the phone awake, then restore Ben's settings). Every capture
  and input refuses unless Atlas Dev is the focused window on an awake, unlocked screen.
  Screenshots go to `mobile/.device-shots/` (gitignored).
- Device test setup that worked on 2026-11-07:
  - USB: Windows saw no USB device from the phone at all (not even a failed enumeration),
    so the cable or port carried no data. Ben switched to **wireless debugging**: the phone
    appeared by itself in `adb devices` (mDNS, `adb-R5GL21YM1GR-..._adb-tls-connect._tcp`,
    10.0.0.33). **`adb reverse` works over the wireless connection**, so the app keeps
    `http://localhost:3001` and `localhost:8081` and nothing is exposed on the network (the
    2026-10-17 note that reverse fails over wireless no longer holds).
  - Keep the phone awake: the app holds the screen on in dev builds (`mHoldScreenWindow`
    shows the Atlas Dev window). For installs, temporarily set
    `settings put system screen_off_timeout 600000` and
    `settings put global stay_on_while_plugged_in 7`; restore the originals afterwards
    (Ben's phone: 30000 and 0).
  - Android 17 changed `dumpsys activity activities` (`ResumedActivity:` lines, no
    `topResumedActivity`). Gate captures on `mCurrentFocus` in `dumpsys window` plus
    `isKeyguardShowing` and `mWakefulness=Awake`.
- Phase 3 design notes found in the review (decide or build when the screen is ported):
  - Done in step 02: screens that the web renders outside `AppLayout` call
    `useOutsideTabLayout()` (`src/hooks/useOutsideTabLayout.js`); the tab content unmounts
    while they are open and mounts fresh on return, on the same tab. Profile uses it; the
    active workout (step 05) must add it; Coach (step 12) relies on it for its fresh chat.
    The routine detail must not use it.
  - Done in step 01: the `?tab=` param is replaced by `requestTab()`
    (`src/lib/tabRequest.js`), which fires every time. Steps 05-07 use it for
    "Continue -> History".
  - Done in step 01: the onboarding endings follow the web code, which differs from the
    earlier note here: "Build it" shows Home first, then My Workouts at about 1.6 s, and the
    banner never appears (KNOWN_BUGS #13).
  - The 3D canvas must block the tab swipe per touch (the web ignores touches that start on
    the canvas), through a gesture relation between the canvas gesture and the pager's pan,
    not by disabling the swipe for the whole Home tab.
  - Splash artwork and icon are Phase 4. Today the RN splash is a plain #0a0a0f background.
  - Phase 4 size review: `assets/images/grain@2x.png` is 926 KB (RGBA noise barely
    compresses) for a layer drawn at 2.8% opacity. Try a smaller or grayscale tile, and keep
    it only if it costs no frame time (decision Q16).
- Session start checklist:
  1. Read this file and `MIGRATION_PLAN.md`, and check `git log`.
  2. Confirm ports 3001, 5173 and 8081 are free (see the port note above) and the original
     project is not running.
  3. Connect the phone (USB with a data cable, or wireless debugging), using the adb at the
     real SDK path, then the two `adb reverse` commands (they work over both; Environment >
     Phone connection).
  4. Start the server (`npm run dev:server`), unless Ben's `npm run dev` already runs in this
     copy, and Metro (`npx expo start --dev-client` in `mobile/`).

- Ben's direction (2026-10-17): move on to the app itself and its features, following the
  plan. Order: finish Phase 1 steps 3-4, write the Phase 1 report, then Phase 2 (foundation:
  navigation, theme, API layer, auth screens, app shell), then Phase 3 screens in the planned
  order.

### Decisions
- **Tab order, Ben 2026-11-30 (intentional divergence from the web):** Home moves to the
  middle. RN order: Workouts, History, Home, Progress, Coach (Home and History swap). The web
  keeps Workouts, Home, History, Progress, Coach and is not changed from this copy (Ben may
  change it himself in the original `Fitness-app` folder). The order lives only in `TABS`
  (`src/screens/AppShell.js`): the bottom bar, the swipe order and the Home / Workouts indexes
  (now derived from the keys) all follow it. A fresh start still opens on Home, and Android
  back from another tab still goes to Home. Parity checks must not flag this difference.
- **Exercise picker keyboard, Ben 2026-11-30 (intentional divergence from the web):** the
  picker opens with the keyboard down; the search field is focused, and the keyboard shown,
  only when Ben taps it. The web focuses the search on open (a 100 ms timer, ported 1:1 and
  removed from `src/components/ExercisePicker.js`). Dragging the list also closes the keyboard
  and blurs the search (`keyboardDismissMode="on-drag"`, Ben the same day; Chrome keeps it
  open). Everything else about the search (clear button, chips and taps closing the keyboard)
  is unchanged. Checked over adb 2026-11-30: no focus and no keyboard on open; a tap focuses
  and typing filters; with the keyboard up one tap on ✕, Done or "+ Create Superset" acts at
  once. Parity checks must not flag this.
- **Exercise detail sheet height, Ben 2026-11-30 (intentional divergence from the web):** the
  sheet hugs its content (no `minHeight`; `maxHeight` stays 88% and a long description
  scrolls). The web's `min-height: 54vh` left ~170 dp of blank space under a short
  description; it is not a reserved media slot (no GIF / animation exists in the web, the
  `exercises` table or the API). While a partial item loads (the (i) on a routine row), the
  loading area has a fixed height close to typical content, so the sheet does not open small
  and jump up when the description arrives. `src/components/ExerciseDetailSheet.js`. The
  question comes back with the technique-media feature (Post-migration backlog). Parity
  checks must not flag this.
- **Bug rule, Ben 2026-11-29** (replaces the 2026-11-28 rule, under which visible bugs were to
  be fixed in the web and ported): Atlas native will become the main app, so bugs are **fixed
  in the RN app only**. The web client (`client/`) stays untouched as the behavior reference.
  The same day Ben widened it: "if we find bugs along the way, we must fix them and log them,
  to make the app better", so this covers every bug found, visible or not (until then
  invisible bugs were to be ported as is). Every fix is marked in the "Fixed" column of
  `KNOWN_BUGS.md` ("RN only", with the date) and described in its "Fixed in RN only" table, so
  the final web vs native comparison knows which differences are deliberate. Everything else
  stays at parity with the web; product changes still wait until after the port. First
  applied to #13-#17 (2026-11-29).
- DB copy via `createdb -T` (a block-level template copy, verified identical) rather than
  `pg_dump`.
- The server's DB target is verified from the database side, because `/api/health` does not name
  the database.
- Phase 0 was done by reading every client file and the server routes directly. The planned
  parallel-agent workflow could not run: its first attempt hit the session usage limit, and the
  Workflow tool was unavailable afterwards.
- Ben accepted every Phase 0 recommendation (`MIGRATION_PLAN.md` section 12a): SDK 58,
  expo-router, local builds, the `.dev` app id during development, Bearer opt-in through
  `X-Auth-Mode: token`, own Sheet component, gifted-charts, reorderable-list,
  react-native-marked, view-shot, AsyncStorage with the same keys, a separate streaming fix
  commit after the spike, and keeping the +15 minute rule.
- Ben, 2026-10-17:
  - Language is **JavaScript**; TypeScript may come later (Q3).
  - A local `testPro` user may be created in `fitness_app_rn` for testing (Q7). Create it when
    the coach spike needs it.
  - The app is not on Play yet. The Capacitor build was only installed on Ben's phone, so there
    is no versionCode constraint and no store users to migrate (Q13, Q15).
  - The original project's `main` is the main version.
- Android MCP installed (see Environment) so the device can be inspected during Phases 1-5.
- Native projects use Continuous Native Generation: `mobile/android/` is generated by
  `expo prebuild` and gitignored. Every native setting lives in `app.json`, `app.config.js` or
  a config plugin, so a fresh prebuild reproduces the build.
- The Windows path problems are solved inside the toolchain (CMake 3.31.6, SDK junction, linker
  quoting plugin), not by moving the project. The folder layout Ben chose stays as it is.
- Local dev networking will use `adb reverse` (8081 for Metro, later 3001 for the API), so the
  app talks to `localhost` on the PC with no LAN IP and no firewall rule. This replaces the
  `10.0.2.2` / LAN IP idea in plan section 3.

- Ben decided to **keep the current local Postgres password** for now (2026-10-17). The risk is
  low: Postgres accepts only localhost connections (pg_hba, scram-sha-256), and no firewall rule
  exposes ports 5432/5433 (network profile Public). Rotate it if the same password is used
  anywhere else, or before Postgres is ever opened to the network.
- Ben's phone runs Android 16 (SDK 36) in Hebrew. The app must stay LTR (parity item added to
  plan section 4.1). Check `I18nManager` / the `expo-localization` RTL settings in Phase 2.
  The generated manifest has `android:supportsRtl="true"`.
- 2026-10-18: the app signs in with token mode from the start (spikes included), so the dev
  app's native cookie jar never holds auth cookies.
- 2026-10-18: `npm audit` reports 28 findings (7 moderate, 21 high), all in build tooling
  (Metro and braces/micromatch, node-forge in Expo code signing, uuid in the xcode package),
  none in the app's runtime code. `npm audit fix --force` would break the SDK 58 pins, so they
  are left to Expo's patch releases.
- 2026-10-18, for the Phase 4 permission audit (merged debug manifest):
  - `USE_BIOMETRIC` and `USE_FINGERPRINT` come from `androidx.biometric` (a dependency of
    `expo-secure-store`). Biometrics are not used: block them with `android.blockedPermissions`.
  - Expo's default permissions are in the main manifest because `android.permissions` is not
    set: `SYSTEM_ALERT_WINDOW`, `VIBRATE`, `READ_EXTERNAL_STORAGE` / `WRITE_EXTERNAL_STORAGE`
    (max SDK 32). Set `android.permissions` explicitly. The Capacitor app declares only
    INTERNET and the photo permissions.
  - Debug-only: `ACCESS_LOCAL_NETWORK` (react-android debug), `CHANGE_WIFI_MULTICAST_STATE`
    (expo-dev-launcher). Check the release manifest separately.

### Open questions
- None blocking.
- For the original repo (`main`, then Neon), Ben 2026-11-30: duplicate exercises in the seed
  data, KNOWN_BUGS #40 (Standing Calf Raise ids 9 / 70, Wrist Curl ids 11 / 85). Not fixed
  in this copy; the fix is a migration on `main` that remaps references before deleting.
- For Phase 2 (behavior change, Ben decides): on launch with stored tokens but no network,
  the web's restore fails and the user is shown as signed out. In a native app that bounces
  an offline user to sign-in. Recommendation: keep the session and show an offline state.
- Production streaming: after the streaming fix is deployed (Ben's call), check the coach on
  production too. Vercel functions may buffer a response independently of this fix.
- Porting the server commits (Ben's call): `b0fa581` (Bearer next to cookies), `e2063a4`
  (coach streaming), `dfed8c5` (routine item PUT: a field present in the body is written
  as sent, null clears; absent fields unchanged; KNOWN_BUGS #19) and `14b1002` (routines
  ownership: a superset group on item update must belong to the same routine, and adding an
  item no longer touches another user's routine; security, KNOWN_BUGS #20) exist only in
  this copy. All four are additive and backward compatible with the web. `e2063a4` alone
  already gives the web and the Capacitor app a streaming coach; `dfed8c5` alone makes the
  web editor's RIR / weight / notes clears stick; `14b1002` closes the hole for every
  client. The RN app needs all four on production before it ships (Phase 5).

### Post-migration backlog
Product work Ben has parked until the migration is merged. Not part of any port step.
- **Exercise technique GIF / animation in ExerciseDetailSheet** (Ben, 2026-11-30) - new
  feature: needs a media field in `exercises`, storage for the files, and the API to return
  it. When it lands, revisit the sheet height (it hugs its content since 2026-11-30, see
  Decisions).
- **Drag lift on routine detail rows** (Ben, 2026-12-01) - for the design pass: the dragged
  row (or superset block) lifts with a small scale and a shadow instead of fading to 0.4
  opacity (the web's `isDragging` style, ported 1:1 in `WorkoutDetailScreen.js`
  `itemRowDragging`). At 0.4 the START button shows through a row dragged near the list top.
  No change during the port.

---

## Final comparison

Measured **at the end of the migration only** (nothing is measured before then), on Ben's phone
(Samsung SM-S947B), with the web app (the Capacitor build or the browser, Ben's choice) and the
RN release build side by side, against the same server and the same test account. Differences
listed in `KNOWN_BUGS.md` as "RN only" are deliberate and are not counted against parity.

| Criterion | How to measure | Web | Native |
|---|---|---|---|
| Cold start to interactive | Force-stop, launch, time until the first tap on a tab responds (median of 5) | | |
| 3D model FPS | Home with the model loaded: rotate for 10 s, frame rate and dropped frames (GPU profiling bars or a frame counter) | | |
| Scroll and sheet smoothness | My Workouts and History long lists, open / drag / close the sheets: dropped frames and visible stutter | | |
| Coach streaming | Same prompt: time to the first token and whether the reply arrives token by token | | |
| Install size | Size on the phone after install (Settings > Apps > Storage) | | |
| Memory use | `adb shell dumpsys meminfo` total PSS after a fixed round (Home, a workout, Coach) | | |
| Ben's day-to-day feel | Ben uses each for a few days of real training and notes what feels better or worse | | |
