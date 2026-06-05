// server/routes/payments.js
// ─────────────────────────────────────────────────────────────
// Stripe integration: checkout, billing portal, webhook.
//
// SECURITY INVARIANTS — must never be violated:
//   1. stripe_customer_id is always read from the DB via req.user.id (JWT).
//      It must never be accepted from the request body.
//   2. stripe_customer_id is never returned to the client.
//   3. The webhook verifies Stripe's signature on every request. Any
//      request that fails verification is rejected with 400 immediately.
//   4. The webhook receives the raw (unparsed) body — wired in index.js
//      before the global express.json() middleware.
//   5. All DB writes from the webhook are idempotent.
// ─────────────────────────────────────────────────────────────
import { Router }    from 'express';
import Stripe        from 'stripe';
import pool          from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Lazy — instantiated on first request so missing env vars don't crash startup
let _stripe = null;
function getStripe() {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY is not set');
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2025-04-30.basil' });
  }
  return _stripe;
}

// ─────────────────────────────────────────────────────────────
// Helper: fetch or create a Stripe customer for the given user.
// Always sources user data from the DB — never from request input.
// ─────────────────────────────────────────────────────────────
async function getOrCreateCustomer(userId) {
  const { rows } = await pool.query(
    'SELECT email, username, stripe_customer_id FROM users WHERE id = $1',
    [userId],
  );
  const user = rows[0];
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

  if (user.stripe_customer_id) return user.stripe_customer_id;

  // No customer yet — create one in Stripe and persist the ID
  const customer = await getStripe().customers.create({
    email:    user.email,
    name:     user.username ?? undefined,
    metadata: { atlas_user_id: userId },
  });

  await pool.query(
    'UPDATE users SET stripe_customer_id = $1 WHERE id = $2',
    [customer.id, userId],
  );

  return customer.id;
}

// ─────────────────────────────────────────────────────────────
// POST /api/payments/checkout  (auth required)
// Creates a Stripe Checkout session for the PRO subscription.
// Returns { url } — client redirects to this URL.
// ─────────────────────────────────────────────────────────────
router.post('/checkout', requireAuth, async (req, res) => {
  try {
    const customerId = await getOrCreateCustomer(req.user.id);

    const session = await getStripe().checkout.sessions.create({
      customer:   customerId,
      mode:       'subscription',
      line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
      // Let Stripe handle the promo-code UI if you add codes in the dashboard
      allow_promotion_codes: true,
      success_url: `${process.env.CLIENT_ORIGIN}/profile?upgraded=true`,
      cancel_url:  `${process.env.CLIENT_ORIGIN}/coach?upgrade=cancelled`,
      metadata:    { atlas_user_id: req.user.id },
    });

    res.json({ url: session.url });
  } catch (err) {
    const status = err.status || err.statusCode || 500;
    console.error('checkout error:', err.message);
    res.status(status).json({ error: err.message || 'Failed to create checkout session' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/payments/portal  (auth required)
// Creates a Stripe Billing Portal session for subscription management.
// Returns { url } — client redirects to this URL.
// ─────────────────────────────────────────────────────────────
router.post('/portal', requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT stripe_customer_id FROM users WHERE id = $1',
      [req.user.id],
    );
    const customerId = rows[0]?.stripe_customer_id;

    if (!customerId) {
      return res.status(400).json({ error: 'No active subscription found' });
    }

    const session = await getStripe().billingPortal.sessions.create({
      customer:   customerId,
      return_url: `${process.env.CLIENT_ORIGIN}/profile?from=portal`,
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error('portal error:', err.message);
    res.status(500).json({ error: 'Failed to create portal session' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/payments/sync  (auth required)
// Authoritatively reconciles is_pro with Stripe by querying the customer's
// live subscriptions — does NOT depend on webhook delivery, event-type
// configuration, or timing. Called when the user returns from the billing
// portal so a cancellation is reflected immediately. Returns { is_pro }.
// ─────────────────────────────────────────────────────────────
router.post('/sync', requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT stripe_customer_id FROM users WHERE id = $1',
      [req.user.id],
    );
    const customerId = rows[0]?.stripe_customer_id;

    // No Stripe customer => definitionally not PRO
    if (!customerId) {
      await pool.query(
        'UPDATE users SET is_pro = false WHERE id = $1 AND is_pro <> false',
        [req.user.id],
      );
      return res.json({ is_pro: false });
    }

    const subs = await getStripe().subscriptions.list({
      customer: customerId,
      status:   'all',
      limit:    10,
    });

    // PRO if any subscription is currently active/trialing and not scheduled
    // to cancel. Mirrors the customer.subscription.updated webhook logic.
    const isPro = subs.data.some(
      s => (s.status === 'active' || s.status === 'trialing') && !s.cancel_at_period_end,
    );

    await pool.query(
      'UPDATE users SET is_pro = $1 WHERE id = $2 AND is_pro <> $1',
      [isPro, req.user.id],
    );

    res.json({ is_pro: isPro });
  } catch (err) {
    console.error('sync error:', err.message);
    res.status(500).json({ error: 'Failed to sync subscription status' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/payments/webhook  (no auth — Stripe calls this directly)
//
// Receives the raw body (wired before express.json() in index.js).
// Rejects immediately with 400 on any signature failure.
// All DB writes are idempotent.
// ─────────────────────────────────────────────────────────────
router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];

  let event;
  try {
    // req.body is a raw Buffer here — do not parse it before this call
    event = getStripe().webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {

      // ── Subscription activated (new or renewed after lapse) ──
      case 'checkout.session.completed': {
        const session = event.data.object;
        if (session.mode !== 'subscription') break;

        const customerId = session.customer;
        const userId     = session.metadata?.atlas_user_id;

        if (userId) {
          // Idempotent: sets is_pro = true and records the customer ID.
          // Always overwrite stripe_customer_id with the latest from Stripe so the
          // most recent checkout's customer is the one we cancel against — important
          // when a test user has run multiple checkouts.
          await pool.query(
            `UPDATE users
                SET is_pro = true,
                    stripe_customer_id = $1
              WHERE id = $2`,
            [customerId, userId],
          );
        }
        break;
      }

      // ── Subscription created — primary activation signal ─────
      // More reliable than checkout.session.completed in some flows
      // (e.g. server-created subscriptions). Find the user by their
      // Stripe customer ID and grant PRO.
      case 'customer.subscription.created': {
        const sub        = event.data.object;
        const customerId = sub.customer;

        // Idempotent: only updates if not already pro
        await pool.query(
          `UPDATE users SET is_pro = true
            WHERE stripe_customer_id = $1 AND is_pro = false`,
          [customerId],
        );
        break;
      }

      // ── Payment succeeded — fallback activation signal ───────
      // Catches activation/renewal if the events above are missed.
      case 'invoice.payment_succeeded': {
        const invoice    = event.data.object;
        const customerId = invoice.customer;

        // Idempotent: only updates if not already pro
        await pool.query(
          `UPDATE users SET is_pro = true
            WHERE stripe_customer_id = $1 AND is_pro = false`,
          [customerId],
        );
        break;
      }

      // ── Subscription updated — covers portal cancellations ───
      // The billing portal's "Cancel plan" button schedules cancellation
      // (cancel_at_period_end = true) or moves the subscription to a non-active
      // status, and fires THIS event — NOT subscription.deleted (which only
      // arrives once the period actually ends). Sync is_pro from the
      // subscription's current state so a cancellation applies immediately.
      case 'customer.subscription.updated': {
        const sub        = event.data.object;
        const customerId = sub.customer;
        const grantsPro  =
          (sub.status === 'active' || sub.status === 'trialing') &&
          !sub.cancel_at_period_end;

        // Idempotent: only writes when the value actually changes
        await pool.query(
          `UPDATE users SET is_pro = $1
            WHERE stripe_customer_id = $2 AND is_pro <> $1`,
          [grantsPro, customerId],
        );
        break;
      }

      // ── Subscription deleted / cancelled ─────────────────────
      case 'customer.subscription.deleted': {
        const sub        = event.data.object;
        const customerId = sub.customer;

        // Idempotent: only updates if currently pro
        await pool.query(
          `UPDATE users SET is_pro = false
            WHERE stripe_customer_id = $1 AND is_pro = true`,
          [customerId],
        );
        break;
      }

      // ── Payment failed — revoke access after grace period ────
      // Stripe retries failed invoices; we revoke immediately on final failure.
      case 'invoice.payment_failed': {
        const invoice    = event.data.object;
        const customerId = invoice.customer;
        // Only revoke on final attempt (next_payment_attempt is null = no more retries)
        if (invoice.next_payment_attempt === null) {
          await pool.query(
            `UPDATE users SET is_pro = false
              WHERE stripe_customer_id = $1 AND is_pro = true`,
            [customerId],
          );
        }
        break;
      }

      default:
        // Unhandled event types — acknowledged and ignored
        break;
    }
  } catch (err) {
    console.error(`Webhook handler error (${event.type}):`, err.message);
    // Return 500 so Stripe retries the event
    return res.status(500).json({ error: 'Webhook handler failed' });
  }

  res.json({ received: true });
});

export default router;
