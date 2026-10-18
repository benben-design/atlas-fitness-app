// mobile/src/lib/config.js
// ─────────────────────────────────────────────────────────────
// API base URL, from EXPO_PUBLIC_API_URL (mobile/.env.local during development).
// Development builds talk only to the local server. The production URL is configured in
// Phase 5, and a development build refuses it at startup, so a dev session can never read
// or write production data.
// ─────────────────────────────────────────────────────────────
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

if (__DEV__ && /vercel\.app/i.test(API_URL)) {
  throw new Error('Development builds must not use the production API. Check EXPO_PUBLIC_API_URL.');
}
