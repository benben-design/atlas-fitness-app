// client/src/components/PaywallSheet.jsx
import { useState, useEffect } from 'react';
import { createPortal }        from 'react-dom';
import { useDragDismiss }      from '../hooks/useDragDismiss.js';
import styles from './PaywallSheet.module.css';

const BULLETS = [
  'AI Coach — 350 messages/month',
  'AI Workout Generator',
  'Smart weight suggestions',
];

export default function PaywallSheet({ onClose, feature = 'Pro Features' }) {
  const [visible, setVisible] = useState(false);

  const { elementRef, handleRef, backdropRef } = useDragDismiss({ onClose });

  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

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
          disabled
        >
          COMING SOON
        </button>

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
