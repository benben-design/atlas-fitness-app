// client/src/components/PaywallSheet.jsx
import { useState, useEffect, useRef } from 'react';
import { createPortal }        from 'react-dom';
import { useDragDismiss }      from '../hooks/useDragDismiss.js';
import { useAuth }             from '../hooks/useAuth.jsx';
import {
  isPurchasesSupported,
  fetchProOffer,
  purchaseProPackage,
  restoreProPurchases,
} from '../lib/revenuecat.js';
import styles from './PaywallSheet.module.css';

const BULLETS = [
  'AI Coach — 150 messages/month',
  'AI Workout Generator',
  'Smart weight suggestions',
];

// CTA lifecycle: 'idle' (web fallback) | 'loading' | 'ready' | 'error'
//                | 'purchasing' | 'restoring'
export default function PaywallSheet({ onClose, feature = 'Pro Features' }) {
  const [visible, setVisible] = useState(false);
  const { patchUser, refreshUser } = useAuth();

  const supported = isPurchasesSupported();               // native + configured key
  const [phase,   setPhase]   = useState(supported ? 'loading' : 'idle');
  const [pkg,     setPkg]     = useState(null);
  const [price,   setPrice]   = useState(null);
  const [notice,  setNotice]  = useState(null);           // inline message (uses .pricing)

  const aliveRef = useRef(true);

  const { elementRef, handleRef, backdropRef } = useDragDismiss({ onClose });

  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => () => { aliveRef.current = false; }, []);

  // Load the current offering + live price (native only).
  const loadOffer = async () => {
    setPhase('loading');
    setNotice(null);
    const { package: p, priceString, error } = await fetchProOffer();
    if (!aliveRef.current) return;
    if (error || !p) {
      setPhase('error');
      setNotice("Couldn't load pricing. Tap to retry.");
      return;
    }
    setPkg(p);
    setPrice(priceString);
    setPhase('ready');
  };

  useEffect(() => {
    if (supported) loadOffer();
  }, [supported]);

  // Shared success path: unlock immediately (local), then reconcile with the
  // server once the webhook writes is_pro. We only update the cached user
  // object, changing nothing about how it's read.
  //
  // Both flags are set because this is a real purchase: is_pro is genuinely
  // true now (the webhook is about to confirm it), and effective entitlement
  // follows from it. refreshUser() below replaces both with server truth.
  const onProUnlocked = () => {
    patchUser({ is_pro: true, is_pro_effective: true });
    refreshUser();            // fire-and-forget; syncs the authoritative value
    onClose();
  };

  const handlePurchase = async () => {
    if (phase === 'error')    return loadOffer();   // retry loading the offer
    if (phase !== 'ready' || !pkg) return;

    setPhase('purchasing');
    setNotice(null);
    const { ok, cancelled, pro, error } = await purchaseProPackage(pkg);
    if (!aliveRef.current) return;

    if (cancelled)        { setPhase('ready'); return; }
    if (ok && pro)        return onProUnlocked();
    if (ok && !pro) {
      setPhase('ready');
      setNotice("Purchase received — activating PRO. Tap Restore in a moment if it doesn't unlock.");
      return;
    }
    setPhase('ready');
    setNotice(error ? 'Purchase failed. Please try again.' : 'Something went wrong. Please try again.');
  };

  const handleRestore = async () => {
    if (phase === 'purchasing' || phase === 'restoring') return;
    setPhase('restoring');
    setNotice(null);
    const { ok, pro, error } = await restoreProPurchases();
    if (!aliveRef.current) return;

    if (ok && pro) return onProUnlocked();
    setPhase(pkg ? 'ready' : 'error');
    setNotice(
      error ? "Couldn't restore purchases. Please try again."
            : 'No active purchases found to restore.',
    );
  };

  // ── CTA label per phase ─────────────────────────────────────────────────────
  const ctaLabel = (() => {
    if (!supported)             return 'COMING SOON';
    if (phase === 'loading')    return 'LOADING…';
    if (phase === 'purchasing') return 'PROCESSING…';
    if (phase === 'restoring')  return 'PLEASE WAIT…';
    if (phase === 'error')      return 'RETRY';
    return price ? `GO PRO · ${price}` : 'GO PRO';
  })();

  const ctaDisabled =
    !supported || phase === 'loading' || phase === 'purchasing' || phase === 'restoring';

  return createPortal(
    <>
      <div
        className={styles.overlay}
        ref={backdropRef}
        onClick={onClose}
      />
      <div
        className={`${styles.sheet} ${visible ? styles.sheetVisible : ''}`}
        ref={elementRef}
      >
        {/* Drag handle — covers the top strip for swipe-to-dismiss */}
        <div className={styles.dragZone} ref={handleRef}>
          <div className={styles.handle} />
        </div>

        {/* Close button — absolutely positioned top-right */}
        <button
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close"
        >✕</button>

        <div className={styles.sparkle} aria-hidden="true">✦</div>
        <h2 className={styles.heading}>UNLOCK {feature.toUpperCase()}</h2>
        <p className={styles.subtitle}>
          Get unlimited access to AI-powered training tools
        </p>

        <ul className={styles.bullets}>
          {BULLETS.map(b => (
            <li key={b} className={styles.bullet}>
              <span className={styles.check} aria-hidden="true">✓</span>
              {b}
            </li>
          ))}
        </ul>

        <button
          className={styles.trialBtn}
          onClick={handlePurchase}
          disabled={ctaDisabled}
        >
          {ctaLabel}
        </button>

        {notice && <p className={styles.pricing}>{notice}</p>}

        {supported && (
          <button
            className={styles.laterLink}
            onClick={handleRestore}
            disabled={phase === 'purchasing' || phase === 'restoring'}
          >
            {phase === 'restoring' ? 'Restoring…' : 'Restore purchases'}
          </button>
        )}

        <button
          className={styles.laterLink}
          onClick={onClose}
        >
          Maybe later
        </button>
      </div>
    </>,
    document.body
  );
}
