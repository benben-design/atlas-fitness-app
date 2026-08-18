// database/migrations.manifest.js
// ─────────────────────────────────────────────────────────────
// THE run order for every migration. This is the single source of truth —
// the docs point here, and the runner (migrate.js) reads only this.
//
// Why a manifest instead of globbing the directory:
//   · The filenames do not sort into run order alphabetically
//     (migration_pro must run before migration_stripe; "p" < "s" is a
//     coincidence, migration_coach_ratings vs migration_coach_messages is not).
//   · An explicit list makes the order reviewable in a diff.
//   · A stray .sql file in database/ can never be picked up by accident.
//
// Adding a migration: create the .sql file, append its filename here, run
// `npm run db:status` to confirm it shows as pending, then `npm run db:migrate`.
// Never reorder or rename an entry that has already been applied anywhere —
// the ledger records filenames, so a rename reads as a brand-new migration.
// ─────────────────────────────────────────────────────────────

export const MIGRATIONS = [
  'init.sql',
  'migration_users_sessions.sql',
  'migration_subgroups.sql',
  'migration_routines.sql',
  'migration_supersets.sql',
  'migration_rir.sql',
  'migration_progress.sql',
  'migration_onboarding.sql',
  'migration_profile.sql',
  'migration_performance.sql',
  'migration_pro.sql',
  'migration_stripe.sql',
  'migration_rep_type.sql',
  'migration_grips.sql',
  'migration_coach_messages.sql',
  'migration_coach_conversations.sql',
  'migration_coach_ratings.sql',
  'migration_coach_context_cache.sql',
  'migration_comp_pro.sql',
];

// DEFAULT cut-off for `baseline` when the caller does not name one.
//
// Everything up to and including this entry was already applied by hand to the
// local database before the ledger existed, so this is the right default for a
// checkout that matches local. It is NOT a per-database setting: another
// database sitting at a different point is baselined by naming its cut-off on
// the command line, which is a property of that operation, not of this repo:
//
//   node database/migrate.js baseline migration_coach_conversations.sql --url "..."
//
// Do NOT extend this when adding new migrations — anything after it is meant to
// be applied by the runner. It is a historical marker, not a config knob.
export const BASELINE_THROUGH = 'migration_comp_pro.sql';
