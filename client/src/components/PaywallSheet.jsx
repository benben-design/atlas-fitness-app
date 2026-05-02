// client/src/components/PaywallSheet.jsx
import { createPortal } from 'react-dom';
import styles from './PaywallSheet.module.css';

const BULLETS = [
  'AI Coach chat',
  'AI Workout Generator',
  'Smart weight suggestions',
];

export default function PaywallSheet({ isOpen, onClose, feature = 'Pro Features' }) {
  if (!isOpen) return null;

  return createPortal(
    <>
      <div className={styles.overlay} onClick={onClose} />
      <div className={styles.sheet}>
        <div className={styles.handle} />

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
          onClick={() => console.log('Start free trial tapped')}
        >
          START FREE TRIAL
        </button>

        <p className={styles.pricing}>Then $9.99/month · Cancel anytime</p>

        <button className={styles.laterLink} onClick={onClose}>
          Maybe later
        </button>
      </div>
    </>,
    document.body
  );
}
