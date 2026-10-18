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
| Branch | `rn-migration-2` since 2026-10-18, created from `rn-migration` at `a6664fc`. `rn-migration` was created from `18-08-2026_play-launch-3` at `fbb6643`. Ben asked for the numbered series; the newest branch is the current one |
| Database | `fitness_app_rn` on local PostgreSQL 15.4 (`localhost:5432`), a full copy of `fitness_app` made with `createdb -T` |
| Server config | `server/.env`: only `DB_NAME` changed (`fitness_app` -> `fitness_app_rn`). The file is gitignored and untracked |
| Postgres tools | `C:\Program Files\PostgreSQL\15\bin` (on PATH). A PostgreSQL 18 server also runs on port 5433. This project does not use it |
| Android MCP | `@mobilenext/mobile-mcp` 1.0.11 (pinned), added 2026-10-17 with `claude mcp add mobile-mcp -s local -e MOBILEMCP_DISABLE_TELEMETRY=1 -- npx -y @mobilenext/mobile-mcp@1.0.11`. Local scope: stored in `~/.claude.json` for this folder only, not in git. Uses adb from `%LOCALAPPDATA%\Android\Sdk\platform-tools`. Device seen: Samsung SM-S947B over wireless debugging. Remove with `claude mcp remove mobile-mcp -s local` |
| Android toolchain | Android Studio installed; SDK at `%LOCALAPPDATA%\Android\Sdk`; no emulator (AVD) created yet; `java` on PATH is 1.8, so builds use Android Studio's JBR 21 (`C:/Program Files/Android/Android Studio/jbr`) |
| Android build fixes (2026-10-17) | This folder's path breaks native (C++) builds three ways. Fixed without touching the project location: (1) **long paths** - SDK CMake **3.31.6** (ships ninja 1.12.1) instead of the default 3.22.1, installed with the Android CLI (`cmdline-tools;latest` was installed for that); (2) **space in the SDK path** ("Ben Bar-Shai"), which the NDK does not support - junction **`C:\AndroidSdk`** points to the real SDK and is used as `sdk.dir`; (3) **apostrophe** ("Ben's Learning") breaks linker response files - config plugin `mobile/plugins/withWindowsNativeBuildFixes.js` adds `--rsp-quoting=windows` on Windows only. `sdk.dir` / `cmake.dir` live in the untracked `mobile/android.local.properties`, which prebuild copies into `android/`. Remove the junction with `rmdir C:\AndroidSdk` (this does not delete the SDK) |
| Android build commands | From `mobile/`: `npx expo prebuild --platform android --no-install`. Then from `mobile/android/`, with `JAVA_HOME=<Android Studio>/jbr` and `ANDROID_HOME=C:/AndroidSdk`: `./gradlew.bat assembleDebug -PreactNativeArchitectures=arm64-v8a`. The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. `android/` is generated (Continuous Native Generation) and not in git |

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

### Next
- Phase 1, step 3: coach streaming spike (plan section 9.2).
  1. Start the local server (`npm run dev:server` from the repo root, after checking that ports
     3001 and 5173 are free and the original project is not running).
  2. Create the local `testPro` user in `fitness_app_rn` (approved by Ben) with a
     `comp_pro_expires_at` grant.
  3. From the app, stream `/api/coach/chat` through `expo/fetch` with
     `Accept-Encoding: identity`, and record token timing.
- Step 4: the Bearer auth server change in its own commit (plan section 6), plus login,
  refresh and logout from the app. Then write the Phase 1 results and STOP for Ben's approval.
- Ben's direction for the next session (2026-10-17): move on to the app itself and its
  features, following the plan. Order: finish Phase 1 steps 3-4 (both are short, and the coach
  and auth screens depend on them), write the Phase 1 report, then Phase 2 (foundation:
  navigation, theme, API layer, auth screens, app shell), then Phase 3 screens in the planned
  order.
- Session start checklist:
  1. Read this file and `MIGRATION_PLAN.md`, and check `git log`.
  2. Confirm ports 3001, 5173 and 8081 are free and the original project is not running.
  3. Reconnect the phone (Wireless debugging), using the adb at the real SDK path.
  4. Start Metro in LAN mode.

### Decisions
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

### Open questions
- None blocking.
