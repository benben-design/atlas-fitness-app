# Step 11 - Paywall UI and PRO gates

## Goal
A non-PRO user who reaches a PRO feature sees the real paywall sheet. Purchases stay off
until Phase 4, so the sheet shows the same state the web shows without a RevenueCat key.

## Read first
- `client/src/components/PaywallSheet.jsx` and its CSS module, `client/src/lib/revenuecat.js`.
- Checklist 4.19. Risk R8 (paywall store compliance, flag only).
- Current RN: `src/lib/revenuecat.js` (Phase 2 stub: purchases unsupported), `useAuth`
  (`is_pro`, `is_pro_effective`), the shared `Sheet`.

## Build
1. `PaywallSheet` per 4.19 with every CTA state from the web code, even the ones only Phase 4
   can reach (loading, price, retry, processing). Today it must show the web's "purchases
   unavailable" state ("COMING SOON"), driven by the RevenueCat stub, not hard-coded.
2. Restore and the purchase handlers call the stub, so Phase 4 only has to fill the stub in.
   List them as Phase 4 stubs.
3. Gates: features are gated on `is_pro_effective`, price and restore on the raw `is_pro`,
   exactly as the web. Wire the first entry point that exists now: My Workouts "AI Generate"
   for a non-PRO user opens the paywall with the feature name "Workout Generator" (the PRO
   path stays a stub until step 13). The coach entry points are wired in step 12.
4. Check the active workout suggestion pill from step 05 follows the same gate rule.

## Verify on the phone
- `testFree` (create it per 00-common if it does not exist): My Workouts "AI Generate" opens
  the paywall with the right title; every visible text matches the web; drag to dismiss,
  "Maybe later", Android back.
- `testPro`: "AI Generate" does not open the paywall (stub logs).
- A user with an expired `comp_pro_expires_at` is treated as non-PRO (ask Ben before changing
  the date on `testPro`, and restore it exactly, as Phase 1 did).

## Report to Ben
R8: the web paywall has no Terms / Privacy links and no auto-renew text, which store review
usually requires. Parity kept; remind him it must be fixed before Phase 5.

## Done when
The 4.19 items reachable without purchases are ticked; the rest are marked Phase 4.
