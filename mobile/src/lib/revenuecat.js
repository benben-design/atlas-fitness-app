// mobile/src/lib/revenuecat.js
// ─────────────────────────────────────────────────────────────
// RevenueCat, same exports and results as client/src/lib/revenuecat.js. Until Phase 4 wires
// react-native-purchases, purchases are unsupported here, which is exactly the web's state
// without an API key: the paywall shows "COMING SOON", and the auth lifecycle calls are no-ops.
// ─────────────────────────────────────────────────────────────

export function isPurchasesSupported() {
  return false;
}

export async function initPurchases() {}

export async function identifyPurchases() {}

export async function logoutPurchases() {}

// → { package, priceString, error }
export async function fetchProOffer() {
  return { package: null, priceString: null, error: 'unsupported' };
}

// → { ok, cancelled, pro, error }
export async function purchaseProPackage() {
  return { ok: false, cancelled: false, pro: false, error: 'unsupported' };
}

// → { ok, pro, error }
export async function restoreProPurchases() {
  return { ok: false, pro: false, error: 'unsupported' };
}
