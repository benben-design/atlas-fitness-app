# Store Launch

The single source of truth for shipping **Atlas** to the **Google Play Store** (first) and
**Apple App Store** (after). Migrated here from the old root `STORE_LAUNCH_CHECKLIST.md` so it
auto-loads into context every session. Keep status markers (`[x]`/`[ ]`/✅/⏳) current as work
lands.

> **Strategy (locked):** Build & wire up *everything* in code first; create paid accounts
> (Play $25, Apple $99, RevenueCat) and do **Monetization LAST**. No money or sign-ups until
> the rest is proven. Phase 0 *decisions* are done; its *account* tasks are deferred.

> **Platform reality:** Development is on **Windows**. Android builds & ships entirely from
> Windows. **iOS requires macOS + Xcode** — ship **Android first**, add iOS once Mac/cloud-Mac
> access exists. Nothing below blocks Android. iOS is in scope but last.

> **Build/run a local Android build does NOT require any paid account.** Android Studio is a
> free IDE; the $25 Play account is only needed at submission (Phase 8 / Phase E).

---

## Current Session Order (Android-first → iOS after)

The active working sequence agreed for the next sessions. Maps onto the detailed phases below.

- **Phase A — Prove the Android shell runs.** Prod API URL ✅, clean `build` + `cap sync` ✅,
  Android photo permission ✅. **Remaining:** install Android Studio → run on a real mid-range
  phone → confirm login persists across restart → confirm core loop (log a set → open coach →
  reopen still logged in) → decide CapacitorHttp fallback *only if* auth fails. See
  [android-device-test.md](android-device-test.md).
- **Phase B — Restore the revenue path (RevenueCat).** Play account → RevenueCat account →
  decide PRO pricing → create products → `@revenuecat/purchases-capacitor` → replace the
  "COMING SOON" button in `PaywallSheet.jsx` with a real purchase flow + live prices → add
  "Restore Purchases" → server RevenueCat webhook flips `users.is_pro` → test with a Play
  license-tester; confirm cancel/expiry revokes PRO. *(This is the separate monetization track.)*
- **Phase C — Legal & compliance.** Domain → privacy policy URL → ToS URL → support contact →
  Play Data Safety form → age-rating questionnaire → confirm no medical-app health claims.
- **Phase D — Store assets & listing.** App icon (verify clean) → feature graphic (1024×500) →
  4–8 phone screenshots from a real build → listing copy (name, short + full keyword-optimized
  description, Health & Fitness category).
- **Phase E — Build, test, submit (Android).** Generate signing keystore + **back it up** →
  signed release → Play Internal Testing → closed beta → promote to production.
- **Phase F — OTA live updates.** Capgo updater plugin (one store submission to activate) → CI
  so push to `main` ships the web bundle OTA. Rule: only web changes go OTA; native still resubmits.
- **Phase G — iOS (after Android is live).** Mac/cloud-Mac → Apple Developer ($99/yr) →
  `cap add ios` + Info.plist photo usage string → same PRO products in App Store Connect
  (RevenueCat unifies both) → TestFlight → submit.

---

## How App Updates Reach Users (mental model)

| Change | How it ships | Store review? |
|---|---|---|
| **Backend** — server (Vercel) / DB (Neon) / API | Push to `main` → live in **seconds** for all users | ❌ Never |
| **Frontend** — UI tweak, screen, styling, JS fix | **OTA Live Update** (Phase F) — *or* store resubmit | ❌ With OTA |
| **Native** — new plugin, permission, icon, bundle ID, Capacitor upgrade | Rebuild + **resubmit** | ✅ Required |

~90% of day-to-day iteration is pure web → OTA-able. Native changes are rare.

---

## Detailed Phase Checklist

### Phase 0 — Decisions & Accounts
- [x] **Bundle ID locked** → `com.benbarshai.atlas` (in `capacitor.config.ts` + Android project). Permanent.
- [ ] **Google Play Developer account** — $25 one-time.
- [ ] **Apple Developer Program** — $99/year (iOS only).
- [ ] **RevenueCat account** — free under ~$2.5k/mo. Single source of truth for PRO across both stores.
- [ ] **Decide PRO pricing** — monthly + annual with a trial is the standard fitness pattern.
- [ ] **Register a domain** — needed for privacy policy / support / marketing URLs.

### Phase 1 — App Identity & Assets
- [ ] **App icon** — 1024×1024 PNG master (no transparency, no rounded corners).
- [ ] **Splash screen** — high-res logo on brand bg (`#0a0a0f`).
- [ ] **Adaptive icon (Android)** — foreground + background layers.
- [ ] Generate all sizes via **`@capacitor/assets`** (one source → every density). ← *I can set this up.*
- [ ] **Feature graphic (Play)** — 1024×500 banner.
- [ ] **Screenshots** — phone + tablet, 4–8, from a real build (3D model, logging, progress, coach).
- [ ] **App Store preview video** (optional).

### Phase 2 — Native Shell (Capacitor)
- [x] `appId` + `appName` set in `client/capacitor.config.ts` (`com.benbarshai.atlas` / Atlas).
- [x] `npm run build` + `npx cap add android` done — `client/android/` exists (tracked in git).
- [x] **Android media permission** — `READ_MEDIA_IMAGES` (API 33+) + `READ_EXTERNAL_STORAGE`
      (`maxSdkVersion=32`) in `AndroidManifest.xml`. Gallery picker only, no `CAMERA`. iOS:
      `NSPhotoLibraryUsageDescription` ⏳ on Mac. See [capacitor.md](capacitor.md).
- [x] **Status bar styled** — `@capacitor/status-bar` dark theme on launch (App.jsx). ⏳ verify
      notch / home-indicator insets on a real device.
- [x] **Splash screen** — `@capacitor/splash-screen`, `launchAutoHide:false` + JS `hide()` on mount; no white flash.
- [ ] **Deep-link / universal-link** config (not required for v1).
- [ ] **Android signing keystore** — generate + **back it up securely** (lose it = can never update the app).
- [ ] Test on a **real mid-range Android device**, not just an emulator.

### Phase 3 — Monetization (In-App Purchases) — *separate track, do LAST*
Stripe is removed; stores require their own IAP for digital goods.
- [ ] Create the **PRO subscription product(s)** in Play Console + App Store Connect.
- [ ] Install **`@revenuecat/purchases-capacitor`**.
- [ ] Configure products + entitlements in RevenueCat.
- [ ] **Client:** replace the "Coming Soon" button in `PaywallSheet.jsx` with the RevenueCat
      flow; live prices; handle purchase/restore/cancel. ← *I can build this.*
- [ ] **Server:** RevenueCat **webhook** that flips `users.is_pro` on validated
      purchase/renewal/expiry (reuses `is_pro` gate + `requirePro`). ← *I can build this.*
- [ ] **"Restore Purchases"** button — required by Apple, common rejection cause.
- [ ] Test with **sandbox/test accounts**; verify cancel/expiry revokes PRO.

### Phase 4 — Performance & Quality
- [x] **Code-split the 3D model** — Three.js (~845 KB / 224 KB gzip) is an async chunk, off the auth screen.
- [x] **Code-split the share stack** — `WorkoutShareSheet` (+ html2canvas) lazy-loaded; eager index 860→627 KB.
- [ ] Verify the 3D model on a low-end device (frame rate, memory).
- [ ] Offline / no-network states handled gracefully.
- [ ] Loading / empty / error states audited across all pages.
- [ ] Cold-start time <2–3s to interactive.
- [ ] Accessibility pass — tap targets ≥44px, contrast, screen-reader labels.

### Phase 5 — Production Backend & Security
- [x] **CORS allows native origins** — `https://localhost` (Android) + `capacitor://localhost` (iOS) in `server/index.js`.
- [x] **`VITE_API_URL`** → production (`client/.env.production` → `https://fitness-app-f1xe.vercel.app`),
      loaded automatically by `npm run build`; dev still uses the Vite proxy.
- [ ] All prod env vars set on Vercel (server) + Neon connection string.
- [ ] Rate limits reviewed for real traffic.
- [ ] ⚠️ **Verify cookie auth inside the WebView (on-device)** — cookies are `SameSite=None; Secure`.
      If login doesn't persist, the fix is `CapacitorHttp`, with the AI-coach SSE caveat. Decide
      during device testing, not blindly. Full procedure: [android-device-test.md](android-device-test.md).
- [ ] Anthropic API key usage caps / billing alerts set for the AI coach.

### Phase 6 — Legal & Compliance
- [ ] **Privacy policy** URL — account data, workouts, camera/photo, AI coach (data → Anthropic), analytics.
- [ ] **Terms of Service** URL.
- [ ] **Support / contact** URL or email.
- [ ] **Apple Privacy "Nutrition Label"** — declare every data type.
- [ ] **Google Play Data Safety form** — same, separate form.
- [x] **Account deletion** — `DELETE /api/auth/account` (password-confirmed, cascades) + Profile UI. Done.
- [ ] Age rating questionnaires (both stores).
- [ ] Confirm no health claims that trigger medical-app review.

### Phase 7 — Store Listings
- [ ] App name + short description.
- [ ] Full description (keyword-optimized for ASO).
- [ ] Category (Health & Fitness), tags.
- [ ] Promotional text / "what's new".
- [ ] Contact info, marketing URL.
- [ ] Content rating.

### Phase 8 — Build, Test, Submit
- [ ] **Internal testing track** (Play) / **TestFlight** (iOS) — real-device QA first.
- [ ] Closed beta with a handful of testers.
- [ ] Production release build (signed).
- [ ] Submit for review (Play: hours–days; Apple: ~24–48h, stricter).
- [ ] Respond to rejections (budget 1–2 rounds, especially Apple).

### Phase 9 — Live Updates / OTA
- [ ] Choose a provider — **Capgo** (`@capgo/capacitor-updater`) is the indie-friendly choice.
- [ ] Install + configure the updater (itself a native change → one store submission to activate). ← *I can build this.*
- [ ] Wire a release channel so a push to `main` ships the web bundle OTA.
- [ ] Golden rule: **only web changes go OTA**; native changes still resubmit.

---

### Legend
*I can do this* = code/config work implementable now (some need accounts to actually run).
Unmarked = requires your accounts, assets, money, or decisions.
