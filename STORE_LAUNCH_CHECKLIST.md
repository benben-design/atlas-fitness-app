# Atlas — Store Launch Checklist

The roadmap to shipping Atlas on the **Google Play Store** and **Apple App Store**.
Ordered by dependency: do phases roughly top-to-bottom. Check items off as you go.

> **Strategy (chosen):** Build & wire up *everything* in code first; create paid accounts
> (Play, Apple, RevenueCat) and do **Phase 3 — Monetization LAST**. No money or sign-ups
> until the rest is proven. Phase 0's *decisions* are done; its *account* tasks are deferred.

> **Platform reality:** Development is on **Windows**. Android can be built and shipped
> entirely from Windows. **iOS requires macOS + Xcode** — plan for a Mac, a cloud-Mac CI
> (Codemagic / Ionic Appflow / MacStadium), or ship **Android first** and add iOS later.
> Nothing below blocks Android. **iOS is in scope** — all work is cross-platform.

---

## How App Updates Reach Users (mental model — read this)

Two separate worlds:

| Change | How it ships | Store review? |
|---|---|---|
| **Backend** — server (Vercel) / DB (Neon) / API / content | Push to `main` → live in **seconds** for all users (iOS + Android) | ❌ Never |
| **Frontend** — UI tweak, new screen, styling, JS bug fix | **OTA Live Update** (auto-push to phones) — *or* store resubmit | ❌ With OTA |
| **Native** — new plugin, permission, app icon, bundle ID, Capacitor upgrade | Rebuild + **resubmit** to stores | ✅ Required |

- The React app is bundled *inside* the native shell, so by default UI changes need a
  store resubmission — **unless** you add **OTA Live Updates** (see Phase 9), which lets
  you push web (JS/HTML/CSS) changes directly to users with no review. Both Apple
  (guideline 3.3.2) and Google permit this for web/interpreted content.
- ~90% of day-to-day iteration is pure web → OTA-able. Native changes are rare.

---

## Phase 0 — Decisions & Accounts (prerequisites, do first)

These gate everything else and mostly cost money / require you (not code).

- [x] **Bundle ID locked** → `com.benbarshai.atlas` (set in `capacitor.config.ts` + Android project). Permanent.
- [ ] **Google Play Developer account** — $25 one-time. ([play.google.com/console](https://play.google.com/console))
- [ ] **Apple Developer Program** — $99/year (only if shipping iOS). ([developer.apple.com](https://developer.apple.com))
- [ ] **RevenueCat account** — free tier covers you under ~$2.5k/mo revenue.
      Single source of truth for PRO across both stores. ([revenuecat.com](https://revenuecat.com))
- [ ] **Decide PRO pricing** — monthly and/or annual price points. Needed to create the
      store products. (Annual + monthly with a trial is the standard fitness-app pattern.)
- [ ] **Register a domain** (if you don't have one) — needed for bundle ID, privacy policy
      URL, support URL, and marketing site.

---

## Phase 1 — App Identity & Assets

Design assets — I can wire these into the build once they exist.

- [ ] **App icon** — 1024×1024 PNG master (no transparency, no rounded corners).
- [ ] **Splash screen** — high-res logo on brand background (`#0a0a0f`).
- [ ] **Adaptive icon (Android)** — foreground + background layers.
- [ ] Generate all sizes via **`@capacitor/assets`** (one source image → every density). ← *I can set this up.*
- [ ] **Feature graphic (Play)** — 1024×500 banner.
- [ ] **Screenshots** — phone + tablet, both stores (min 2, recommend 4–8). Capture from a
      real build showing the 3D model, workout logging, progress, coach.
- [ ] **App Store preview video** (optional but converts well).

---

## Phase 2 — Native Shell (Capacitor)

Code/config work — Android-first.

- [ ] Set the real `appId` + `appName` in `client/capacitor.config.ts`.
- [ ] `cd client && npm run build` then `npx cap add android` (and `cap add ios` on a Mac).
- [ ] **Camera permission strings** — you use `@capacitor/camera`:
  - Android: `<uses-permission>` + rationale in `AndroidManifest.xml`.
  - iOS: `NSCameraUsageDescription` + `NSPhotoLibraryUsageDescription` in `Info.plist`.
      *(Missing these = guaranteed rejection.)*
- [x] **Status bar styled** — `@capacitor/status-bar` set to dark theme (light icons, `#0a0a0f` bg)
      on native launch (App.jsx). ⏳ Still verify notch / home-indicator safe-area insets on a real device.
- [x] **Splash screen** — `@capacitor/splash-screen` installed + synced; `launchAutoHide: false`
      with a JS `hide()` on app mount (App.jsx) → native splash bridges straight into the painted
      app, no white flash. Brand bg `#0a0d16`.
- [ ] **Deep-link / universal-link** config if needed later (not required for v1).
- [ ] **Android signing keystore** — generate + **back it up securely** (lose it = can't
      update the app ever again).
- [ ] Test on a **real mid-range Android device**, not just an emulator.

---

## Phase 3 — Monetization (In-App Purchases)

The PRO purchase path. Stripe is removed; stores require their own IAP for digital goods.

- [ ] Create the **PRO subscription product(s)** in Play Console + App Store Connect.
- [ ] Install **`@revenuecat/purchases-capacitor`**.
- [ ] Configure products + entitlements in the RevenueCat dashboard.
- [ ] **Client:** replace the "Coming Soon" button in `PaywallSheet.jsx` with the RevenueCat
      purchase flow; show real prices; handle purchase/restore/cancel. ← *I can build this.*
- [ ] **Server:** add a RevenueCat **webhook endpoint** that flips `users.is_pro` on
      validated purchase/renewal/expiry. (Reuses the existing `is_pro` gate + `requirePro`.) ← *I can build this.*
- [ ] **"Restore Purchases"** button — **required by Apple**, common rejection cause.
- [ ] Test with **sandbox/test accounts** (Play license testers, App Store sandbox users).
- [ ] Verify cancellation/expiry correctly revokes PRO.

---

## Phase 4 — Performance & Quality (App Store-grade polish)

- [x] **Code-split the 3D model** — `MuscleModel` + `MusclePreview` lazy-loaded, so Three.js
      (~845 KB / 224 KB gzip) is now an async chunk, no longer downloaded on the auth/sign-in
      screen. On-brand loader fills the (pre-sized) model slot — no layout shift. React split
      into a cached vendor chunk too.
- [x] **Code-split the share stack** — `WorkoutShareSheet` (+ html2canvas, ~57 KB gzip)
      lazy-loaded at both use sites; only loads when a user shares. Eager `index` 860→627 KB.
- [ ] Verify the 3D model performs on a low-end device (frame rate, memory).
- [ ] Offline / no-network states handled gracefully (you have a remote API on Vercel/Neon).
- [ ] Loading / empty / error states audited across all pages.
- [ ] Test cold-start time (<2–3s to interactive).
- [ ] Accessibility pass — tap targets ≥44px, contrast, screen-reader labels.

---

## Phase 5 — Production Backend & Security

- [x] **CORS allows native origins** — `https://localhost` (Android) + `capacitor://localhost`
      (iOS) added to the allow-list in `server/index.js`. Web origin still via `CLIENT_ORIGIN`.
- [ ] **`VITE_API_URL`** points at the production server deployment (not localhost).
- [ ] All prod env vars set on Vercel (server) + Neon connection string.
- [ ] Rate limits reviewed for real traffic.
- [ ] ⚠️ **Verify cookie auth inside the WebView (on-device).** Cookies are already
      `SameSite=None; Secure` (good). BUT native WebViews (esp. iOS WKWebView) may block
      cross-site cookies. If login doesn't persist on-device, the fix is enabling
      `CapacitorHttp` (`plugins: { CapacitorHttp: { enabled: true } }`) so requests use
      native HTTP + the native cookie jar. **Caveat:** `CapacitorHttp` can break the AI
      coach's SSE streaming — if so, exempt the coach endpoint or move it to a native
      streaming approach. **Decide this during device testing, not blindly.**
- [ ] Anthropic API key usage caps / billing alerts set for the AI coach.

---

## Phase 6 — Legal & Compliance

- [ ] **Privacy policy** — public URL. Required by both stores. Must cover: account data,
      workout data, camera/photo usage, AI coach (data sent to Anthropic), analytics.
- [ ] **Terms of Service** URL.
- [ ] **Support / contact** URL or email.
- [ ] **Apple Privacy "Nutrition Label"** — declare every data type collected.
- [ ] **Google Play Data Safety form** — same, separate form.
- [x] **Account deletion** — `DELETE /api/auth/account` (password-confirmed, cascades to all
      user data) + a subtle "Delete Account" link & confirm modal in Profile. Done.
- [ ] Age rating questionnaires (both stores).
- [ ] Confirm no health claims that trigger medical-app review.

---

## Phase 7 — Store Listings

- [ ] App name + subtitle/short description.
- [ ] Full description (keyword-optimized for ASO).
- [ ] Category (Health & Fitness), tags.
- [ ] Promotional text / "what's new".
- [ ] Contact info, marketing URL.
- [ ] Content rating.

---

## Phase 8 — Build, Test, Submit

- [ ] **Internal testing track** (Play) / **TestFlight** (iOS) — real-device QA first.
- [ ] Closed beta with a handful of testers.
- [ ] Production release build (signed).
- [ ] Submit for review.
  - Google Play: hours–days, mostly automated.
  - Apple: ~24–48h, stricter human review.
- [ ] Respond to any review rejections (budget for 1–2 rounds, especially Apple).

---

## Phase 9 — Live Updates / OTA (recommended — enables "merge to main = app updates")

Lets you push **web (UI/JS)** changes straight to users without a store review.
Backend changes already deploy instantly; this brings the *frontend* close to that too.

- [ ] Choose a provider — **Capgo** (`@capgo/capacitor-updater`) is the affordable,
      open-source-friendly choice for indie apps (Appflow Live Updates is the pricier
      enterprise option).
- [ ] Install + configure the updater plugin (this itself is a native change → needs one
      store submission to activate). ← *I can build this.*
- [ ] Wire a release channel so a push to `main` builds the web bundle and ships it OTA.
- [ ] Keep the golden rule: **only web changes go OTA**; native changes (plugins,
      permissions, icon, bundle ID) still require a store resubmit.
- [ ] Works on **both iOS and Android** (Apple guideline 3.3.2 permits it).

---

## Realistic Sequencing

1. **Phase 0** (accounts/decisions) — you, ~a few days incl. account approval waits.
2. **Phases 2 + 4 + 5** (native shell, perf, prod backend) — get a real Android build running. ← *bulk of my work*
3. **Phase 3** (IAP/RevenueCat) — once a build runs + RC account exists.
4. **Phases 1 + 6 + 7** (assets, legal, listing) — in parallel with the above.
5. **Phase 8** — Android to internal testing, then production. iOS when Mac access is sorted.

**Recommendation:** ship **Android first** (no Mac needed, faster review), use it to validate
IAP + the full flow, then add iOS once you have Mac/cloud-Mac access.

---

### Legend
*I can do this* = code/config work I can implement now (some need your accounts to actually run).
Unmarked items = require your accounts, assets, money, or decisions.
