// client/src/lib/revenuecat.js
//
// RevenueCat purchase integration — the client half of the PRO flow.
// Native-only: every entry point is guarded so the web build compiles and runs
// with no SDK loaded. Configuration is env-driven and NEVER hardcoded — fill the
// VITE_REVENUECAT_* vars in client/.env.production (and client/.env for local
// native testing). Until the API key is set, isPurchasesSupported() is false and
// the app falls back to the non-purchasable state.
//
// The Stage 3 webhook maps purchases to our DB by app_user_id === users.id, so we
// call logIn(user.id) in the auth lifecycle (see useAuth.jsx) — that mapping is
// what lets the webhook flip users.is_pro for the right user.

import { Capacitor } from '@capacitor/core';

// ── Config (env-driven) ──────────────────────────────────────────────────────
const ANDROID_API_KEY = import.meta.env.VITE_REVENUECAT_ANDROID_KEY ?? '';
const IOS_API_KEY     = import.meta.env.VITE_REVENUECAT_IOS_KEY ?? '';
const ENTITLEMENT_ID  = import.meta.env.VITE_REVENUECAT_ENTITLEMENT_ID ?? 'pro';
const OFFERING_ID     = import.meta.env.VITE_REVENUECAT_OFFERING_ID ?? '';   // '' → current offering
const PACKAGE_ID      = import.meta.env.VITE_REVENUECAT_PACKAGE_ID ?? '';    // '' → first available package

function platformApiKey() {
  return Capacitor.getPlatform() === 'ios' ? IOS_API_KEY : ANDROID_API_KEY;
}

// Purchases work only inside the native shell AND with a configured API key.
export function isPurchasesSupported() {
  return Capacitor.isNativePlatform() && !!platformApiKey();
}

// ── SDK loading + one-time configuration ─────────────────────────────────────
let sdkPromise = null;
function loadSdk() {
  if (!sdkPromise) sdkPromise = import('@revenuecat/purchases-capacitor');
  return sdkPromise;
}

let configurePromise = null;
// Configures the SDK exactly once; returns the Purchases object (or null on web).
// Every public call funnels through here, so a purchase/identify can never race
// ahead of configure().
function ensureConfigured() {
  if (!isPurchasesSupported()) return Promise.resolve(null);
  if (!configurePromise) {
    configurePromise = (async () => {
      const { Purchases, LOG_LEVEL } = await loadSdk();
      if (import.meta.env.DEV && LOG_LEVEL?.DEBUG) {
        try { await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG }); } catch { /* non-fatal */ }
      }
      await Purchases.configure({ apiKey: platformApiKey() });
      return Purchases;
    })().catch((err) => {
      configurePromise = null;   // allow a later retry on transient failure
      throw err;
    });
  }
  return configurePromise;
}

function warn(where, err) {
  if (import.meta.env.DEV) console.warn(`[revenuecat] ${where} failed:`, err);
}

function isProActive(customerInfo) {
  return !!customerInfo?.entitlements?.active?.[ENTITLEMENT_ID];
}

// ── Lifecycle ────────────────────────────────────────────────────────────────

// Configure the SDK once on app startup (no-op on web / without a key).
export async function initPurchases() {
  try { await ensureConfigured(); } catch (err) { warn('init', err); }
}

// Identify the signed-in Atlas user to RevenueCat so purchases map to users.id.
export async function identifyPurchases(userId) {
  if (!userId) return;
  try {
    const Purchases = await ensureConfigured();
    if (Purchases) await Purchases.logIn({ appUserID: String(userId) });
  } catch (err) { warn('logIn', err); }
}

// Reset to an anonymous RevenueCat user on sign-out.
export async function logoutPurchases() {
  if (!configurePromise) return;   // never configured → nothing to reset
  try {
    const Purchases = await configurePromise;
    await Purchases.logOut();
  } catch (err) { warn('logOut', err); }   // throws if already anonymous — ignore
}

// ── Offering / purchase / restore ────────────────────────────────────────────

// → { package, priceString, error }. error: 'unsupported' | 'no-offering' | <message>.
export async function fetchProOffer() {
  try {
    const Purchases = await ensureConfigured();
    if (!Purchases) return { package: null, priceString: null, error: 'unsupported' };

    const { current, all } = await Purchases.getOfferings();
    const offering = OFFERING_ID ? (all?.[OFFERING_ID] ?? null) : current;
    if (!offering || !offering.availablePackages?.length) {
      return { package: null, priceString: null, error: 'no-offering' };
    }

    const pkg = PACKAGE_ID
      ? (offering.availablePackages.find(
          (p) => p.identifier === PACKAGE_ID || p.product?.identifier === PACKAGE_ID,
        ) ?? offering.availablePackages[0])
      : offering.availablePackages[0];

    return { package: pkg, priceString: pkg?.product?.priceString ?? null, error: null };
  } catch (err) {
    warn('getOfferings', err);
    return { package: null, priceString: null, error: err?.message ?? 'offerings-failed' };
  }
}

// → { ok, cancelled, pro, error }.
export async function purchaseProPackage(pkg) {
  const Purchases = await ensureConfigured();
  if (!Purchases || !pkg) return { ok: false, cancelled: false, pro: false, error: 'unsupported' };
  try {
    const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg });
    return { ok: true, cancelled: false, pro: isProActive(customerInfo), error: null };
  } catch (err) {
    if (err?.userCancelled) return { ok: false, cancelled: true, pro: false, error: null };
    warn('purchase', err);
    return { ok: false, cancelled: false, pro: false, error: err?.message ?? 'purchase-failed' };
  }
}

// → { ok, pro, error }.
export async function restoreProPurchases() {
  const Purchases = await ensureConfigured();
  if (!Purchases) return { ok: false, pro: false, error: 'unsupported' };
  try {
    const { customerInfo } = await Purchases.restorePurchases();
    return { ok: true, pro: isProActive(customerInfo), error: null };
  } catch (err) {
    warn('restore', err);
    return { ok: false, pro: false, error: err?.message ?? 'restore-failed' };
  }
}
