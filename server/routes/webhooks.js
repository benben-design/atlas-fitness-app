// server/routes/webhooks.js
// ─────────────────────────────────────────────────────────────
// Server-to-server webhooks. These are NOT called by a logged-in user, so
// they do NOT use requireAuth — they authenticate with a shared secret sent
// in the Authorization header and verified against an env var.
//
// RevenueCat is the single source of truth for PRO entitlement: this route is
// the only writer of users.is_pro. The requirePro middleware (the reader) is
// unchanged.
// ─────────────────────────────────────────────────────────────
import { Router }          from 'express';
import { timingSafeEqual } from 'crypto';
import pool                from '../db/pool.js';

const router = Router();

// Atlas user ids are UUIDs. The client sets RevenueCat's app user id to the
// Atlas user UUID, so a valid app_user_id must match this shape. Anonymous
// RevenueCat ids (e.g. "$RCAnonymousID:...") will not match and are ignored —
// guarding here also prevents Postgres "invalid input syntax for type uuid".
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Events that mean the PRO entitlement is (or should be) active.
const GRANT_TYPES = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',        // auto-renew turned back on
  'PRODUCT_CHANGE',        // switched plan, entitlement stays active
  'NON_RENEWING_PURCHASE', // one-time / lifetime unlock
  'SUBSCRIPTION_EXTENDED', // grace period / store-side extension
]);

// Events that mean PRO access is gone right now.
//  - EXPIRATION : subscription actually lapsed (also how stores deliver
//                 refund-driven expiry)
//
// BILLING_ISSUE is intentionally NOT here: a payment failure starts a grace
// period during which the user keeps PRO. If billing recovers, RENEWAL
// re-grants automatically; if it never recovers, EXPIRATION fires and revokes.
const REVOKE_TYPES = new Set(['EXPIRATION']);

// ─────────────────────────────────────────────────────────────
// Constant-time compare so the secret check isn't timing-attackable.
// ─────────────────────────────────────────────────────────────
function timingSafeMatch(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

// ─────────────────────────────────────────────────────────────
// Decide what a RevenueCat event should do to is_pro:
//   'grant' | 'revoke' | 'none'
//
// A plain CANCELLATION (auto-renew off, still inside the paid period) is a
// no-op — the user keeps PRO until it actually EXPIRES. Only a support-issued
// refund cancellation revokes immediately.
// ─────────────────────────────────────────────────────────────
function resolveAction(event) {
  const type = String(event?.type || '').toUpperCase();

  if (GRANT_TYPES.has(type)) {
    // Out-of-order safety: a stale grant for a period that has already ended
    // carries an expiration in the past — ignore it so it can't resurrect PRO.
    // (Missing/null expiration => non-expiring purchase => always grant.)
    const exp = Number(event?.expiration_at_ms);
    if (Number.isFinite(exp) && exp > 0 && exp <= Date.now()) return 'none';
    return 'grant';
  }

  if (REVOKE_TYPES.has(type)) return 'revoke';

  if (type === 'CANCELLATION') {
    // Refunds arrive as a CANCELLATION with cancel_reason CUSTOMER_SUPPORT.
    // Every other cancel_reason (UNSUBSCRIBE, BILLING_ERROR, …) keeps access
    // until the period expires.
    const reason = String(event?.cancel_reason || '').toUpperCase();
    return reason === 'CUSTOMER_SUPPORT' ? 'revoke' : 'none';
  }

  // TEST, TRANSFER, SUBSCRIPTION_PAUSED, INVOICE_ISSUANCE, unknown → no-op.
  return 'none';
}

// ─────────────────────────────────────────────────────────────
// POST /api/webhooks/revenuecat
// ─────────────────────────────────────────────────────────────
router.post('/revenuecat', async (req, res) => {
  // 1) Shared-secret auth (set the same value as the RevenueCat dashboard's
  //    Authorization header). Reject anything that doesn't match.
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[revenuecat] REVENUECAT_WEBHOOK_SECRET is not set — cannot verify webhooks');
    return res.status(500).json({ error: 'Webhook not configured' });
  }
  if (!timingSafeMatch(req.get('authorization') || '', secret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // 2) Parse the event. Be resilient: never make RevenueCat retry over data we
  //    simply can't act on — respond 200 so it doesn't hammer the endpoint.
  const event = req.body?.event;
  if (!event || typeof event !== 'object') {
    console.warn('[revenuecat] webhook with no event object — ignoring');
    return res.status(200).json({ received: true, action: 'none' });
  }

  const action     = resolveAction(event);
  const appUserId  = event.app_user_id;

  if (action === 'none') {
    return res.status(200).json({ received: true, action: 'none', type: event.type });
  }

  // 3) Map app_user_id → users.id. Unknown / non-UUID ids are ignored (200).
  if (!appUserId || !UUID_RE.test(appUserId)) {
    console.warn(`[revenuecat] ${event.type} for non-Atlas app_user_id "${appUserId}" — ignoring`);
    return res.status(200).json({ received: true, action: 'ignored_unknown_user' });
  }

  // 4) Apply. Writing an absolute boolean makes redelivery idempotent.
  try {
    const isPro = action === 'grant';
    const { rowCount } = await pool.query(
      'UPDATE users SET is_pro = $1 WHERE id = $2',
      [isPro, appUserId],
    );

    if (rowCount === 0) {
      console.warn(`[revenuecat] ${event.type}: no Atlas user ${appUserId} — ignoring`);
      return res.status(200).json({ received: true, action: 'ignored_unknown_user' });
    }

    console.log(`[revenuecat] ${event.type} → is_pro=${isPro} for user ${appUserId}`);
    return res.status(200).json({ received: true, action, is_pro: isPro });
  } catch (err) {
    // Transient DB failure: 500 lets RevenueCat retry, which is safe because
    // the operation is idempotent.
    console.error('[revenuecat] DB update failed:', err);
    return res.status(500).json({ error: 'Internal error' });
  }
});

export default router;
