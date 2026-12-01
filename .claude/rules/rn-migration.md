# RN migration copy - overrides the other rules in this folder

This folder (`Fitness-app - Copy`) is the isolated copy used to rebuild the client as a React
Native (Expo) app on the migration branch. Where another file in `.claude/rules/` conflicts
with this one (Neon migrations, "Active branch: main", running the Capacitor app, asking about a
new branch at session start), this file wins.

The migration (native) branch is a numbered series named `DD-MM-YYYY_native-N`, where the date
is the day the branch was opened: `17-10-2026_native-1`, then `18-10-2026_native-2` (branched
from native-1 at `a6664fc`), then `19-10-2026_native-3` (branched from native-2 at `c823ab5`), then
`28-11-2026_native-4` (branched from native-3 at `c0b2285`, pushed 2026-11-29), then
`29-11-2026_native-5` (branched from native-4 at `4ca9568`, pushed 2026-11-30), then
`30-11-2026_native-6` (branched from native-5 at `83b5b69`, pushed 2026-12-01), then
`01-12-2026_native-7` (branched from native-6 at `4627848`, pushed 2026-12-01).
On 2026-11-07 Ben renamed them from `rn-migration`, `rn-migration-2` and `rn-migration-3`; older
docs and commit messages still use the old names. The current one is the newest in the series.
Ben says when to open the next one (`<date>_native-8`, and so on).

Branch model: `main` is the live app (production, in the original `Fitness-app` folder, with
short dated work branches merged back into it). The native series is a long-lived branch off
it. Merge `main` into the current native branch when live work touches `server/`; the native
branch goes into `main` only at the end, or when Ben decides.

Start of every session: read `mobile/MIGRATION_PROGRESS.md` and `mobile/MIGRATION_PLAN.md`,
check `git log`, and continue exactly from "Next". Do not ask about creating a new branch; Ben
asks for one when it is wanted.

## Hard rules
- Work only on the current migration branch. Build the new app in `mobile/`. Never modify
  `client/`.
- Never connect to Neon, never set or use DATABASE_URL, and never call the Neon or Vercel MCP
  tools. Only the local database `fitness_app_rn` is used. Migrations only with Ben's approval.
- Never deploy, never run Vercel commands, never push or merge unless Ben asks (`cp` pushes the
  native branch; Ben accepts its Vercel preview builds). `cpm` from this
  copy merges into `main`, which deploys production. Before running it, merge the latest
  `origin/main` into the current migration branch and resolve the conflicts there.
- Never build, sync or run the Capacitor app from this copy (`client/android`, `npx cap ...`,
  `npm run build` / `npm run preview` in `client/`). Its bundled API URL is production.
- The original project and this copy use the same ports (3001, 5173). Never run both at once.
  Start the server only with `npm run dev` or `npm run dev:server`. Treat any run with an
  EADDRINUSE error as invalid and re-run it.
- Never print, copy or commit secrets, `.env` values, the keystore or `keystore.properties`.
- Server changes must be additive and backward compatible, and cookie auth must keep working.
  Each server change goes in its own small commit.
- Existing bugs go into `mobile/KNOWN_BUGS.md`. Rule since 2026-11-29 (Ben; Atlas native will
  become the main app): **every bug found along the way is fixed in the RN app and logged**,
  visible or not, never in `client/`, which stays untouched as the behavior reference. Mark
  each fix in the "Fixed" column of `KNOWN_BUGS.md` ("RN only") so the final web vs native
  comparison knows which differences are deliberate. Everything else stays at parity
  with the web; no product changes during the port.
- Android MCP / adb: never tap, type or launch anything in the installed production Atlas app
  (`com.benbarshai.atlas`). Use only the development app (`com.benbarshai.atlas.dev`). Ben uses
  this phone personally: before every screenshot or tap, check that Atlas Dev is the foreground
  app. If it is not, capture nothing and ask Ben for the phone.
- Talk to Ben in Hebrew. Code, comments, commit messages and docs are in English. Use plain
  hyphens only, never em or en dashes.

Delete this file when the migration is finished and merged.
