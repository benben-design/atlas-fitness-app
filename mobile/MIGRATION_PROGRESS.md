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
| Branch | `rn-migration`, created from `18-08-2026_play-launch-3` at `fbb6643` |
| Database | `fitness_app_rn` on local PostgreSQL 15.4 (`localhost:5432`), a full copy of `fitness_app` made with `createdb -T` |
| Server config | `server/.env`: only `DB_NAME` changed (`fitness_app` -> `fitness_app_rn`). The file is gitignored and untracked |
| Postgres tools | `C:\Program Files\PostgreSQL\15\bin` (on PATH). A PostgreSQL 18 server also runs on port 5433. This project does not use it |
| Android MCP | `@mobilenext/mobile-mcp` 1.0.11 (pinned), added 2026-10-17 with `claude mcp add mobile-mcp -s local -e MOBILEMCP_DISABLE_TELEMETRY=1 -- npx -y @mobilenext/mobile-mcp@1.0.11`. Local scope: stored in `~/.claude.json` for this folder only, not in git. Uses adb from `%LOCALAPPDATA%\Android\Sdk\platform-tools`. Device seen: Samsung SM-S947B over wireless debugging. Remove with `claude mcp remove mobile-mcp -s local` |
| Android toolchain | Android Studio installed; SDK at `%LOCALAPPDATA%\Android\Sdk`; no emulator (AVD) created yet; `java` on PATH is 1.8, so RN builds need JDK 17+ (Android Studio's bundled JBR) |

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
  with the development app. Take phone screenshots only when the current task needs them.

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

### Open risks from the isolation audit (nothing changed yet; each needs Ben's decision)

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

### Next
- **Waiting for Ben's approval of Phase 0 and answers to the questions in `MIGRATION_PLAN.md`
  section 12.**
- After approval: Phase 1, step 1. Create the minimal Expo app in `mobile/` (SDK from Q1,
  JavaScript, dev build, built locally per Q4), then the 3D spike (section 9.1).

### Decisions
- DB copy via `createdb -T` (a block-level template copy, verified identical) rather than
  `pg_dump`.
- The server's DB target is verified from the database side, because `/api/health` does not name
  the database.
- Phase 0 was done by reading every client file and the server routes directly. The planned
  parallel-agent workflow could not run: its first attempt hit the session usage limit, and the
  Workflow tool was unavailable afterwards.
- Proposals that await Ben's answers (plan section 12): SDK 58, expo-router, local builds,
  Bearer opt-in through `X-Auth-Mode: token`, own Sheet component, gifted-charts,
  reorderable-list, react-native-marked, view-shot, AsyncStorage with the same keys.
- Ben, 2026-10-17:
  - Language is **JavaScript**; TypeScript may come later (Q3).
  - A local `testPro` user may be created in `fitness_app_rn` for testing (Q7). Create it when
    the coach spike needs it.
  - The app is not on Play yet. The Capacitor build was only installed on Ben's phone, so there
    is no versionCode constraint and no store users to migrate (Q13, Q15).
  - The original project's `main` is the main version.
- Android MCP installed (see Environment) so the device can be inspected during Phases 1-5.

### Open questions
- To confirm (my reading of Ben's numbered answers): Q6 the streaming spike may send
  `Accept-Encoding: identity`, with a separate server fix later; Q10 the +15 minute duration
  rule is intentional and kept.
- Still open: Q1 SDK 58 or 57; Q2 expo-router; Q4 local builds; a separate `.dev` application id
  during development, so the dev build does not replace the Atlas app already on Ben's phone;
  Q12 which isolation safeguards to apply; the rest of `MIGRATION_PLAN.md` section 12.
