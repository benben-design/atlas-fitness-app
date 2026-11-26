// mobile/src/lib/stub.js
// ─────────────────────────────────────────────────────────────
// The one action for entry points whose feature is ported in a later Phase 3 step. It only
// logs in development and does nothing else: no fake success, no "coming soon". Every call
// site is listed in MIGRATION_PROGRESS.md > Open stubs with the step that removes it.
// ─────────────────────────────────────────────────────────────
export function stub(feature, step) {
  if (__DEV__) console.log(`[stub] ${feature} - ${step}`);
}
