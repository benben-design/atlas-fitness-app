# RN migration copy - overrides the other rules in this folder

This folder (`Fitness-app - Copy`) is the isolated copy used to rebuild the client as a React
Native (Expo) app on the migration branch. Where another file in `.claude/rules/` conflicts
with this one (Neon migrations, "Active branch: main", running the Capacitor app, asking about a
new branch at session start), this file wins.

The migration branch is a numbered series: `rn-migration` (until 2026-10-17), then
`rn-migration-2` (from 2026-10-18, branched from `rn-migration` at `a6664fc`), then
`rn-migration-3` (from 2026-10-19, branched from `rn-migration-2` at `c823ab5`). The current one
is the newest in the series. Ben says when to open the next one (`rn-migration-4`, and so on).

Start of every session: read `mobile/MIGRATION_PROGRESS.md` and `mobile/MIGRATION_PLAN.md`,
check `git log`, and continue exactly from "Next". Do not ask about creating a new branch; Ben
asks for one when it is wanted.

## Hard rules
- Work only on the current migration branch. Build the new app in `mobile/`. Never modify
  `client/`.
- Never connect to Neon, never set or use DATABASE_URL, and never call the Neon or Vercel MCP
  tools. Only the local database `fitness_app_rn` is used. Migrations only with Ben's approval.
- Never deploy, never run Vercel commands, never push or merge unless Ben asks. `cpm` from this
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
- Existing bugs go into `mobile/KNOWN_BUGS.md`. Do not fix them unless they block the current
  step.
- Android MCP / adb: never tap, type or launch anything in the installed production Atlas app
  (`com.benbarshai.atlas`). Use only the development app (`com.benbarshai.atlas.dev`). Ben uses
  this phone personally: before every screenshot or tap, check that Atlas Dev is the foreground
  app. If it is not, capture nothing and ask Ben for the phone.
- Talk to Ben in Hebrew. Code, comments, commit messages and docs are in English. Use plain
  hyphens only, never em or en dashes.

Delete this file when the migration is finished and merged.
