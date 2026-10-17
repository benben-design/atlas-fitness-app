// mobile/app.config.js
// ─────────────────────────────────────────────────────────────
// Two app variants built from the same code:
//   APP_VARIANT=production  -> "Atlas"     com.benbarshai.atlas      (store app, Phase 5 only)
//   anything else (default) -> "Atlas Dev" com.benbarshai.atlas.dev
// The dev variant installs next to the Capacitor Atlas on the same phone, so a development
// build can never replace the real app (or its sign-in and data) by accident.
// ─────────────────────────────────────────────────────────────
const IS_PRODUCTION = process.env.APP_VARIANT === 'production';

export default ({ config }) => ({
  ...config,
  name:   IS_PRODUCTION ? 'Atlas' : 'Atlas Dev',
  scheme: IS_PRODUCTION ? 'atlas' : 'atlas-dev',
  android: {
    ...config.android,
    package: IS_PRODUCTION ? 'com.benbarshai.atlas' : 'com.benbarshai.atlas.dev',
  },
  ios: {
    ...config.ios,
    bundleIdentifier: IS_PRODUCTION ? 'com.benbarshai.atlas' : 'com.benbarshai.atlas.dev',
  },
});
