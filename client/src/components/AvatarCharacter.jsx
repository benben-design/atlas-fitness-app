// client/src/components/AvatarCharacter.jsx
// Animated cartoon character avatar — boy / girl / generic.
// Accepts: gender ('male' | 'female' | null), color (hex), size (px), className.
import styles from './AvatarCharacter.module.css';

const C  = '#0d0d1a'; // main dark body colour
const CH = '#06060e'; // hair / darker accents

// ── Boy ──────────────────────────────────────────────────────────
function MaleCharacter() {
  return (
    <>
      {/* ─ back layer: arms, legs, shirt ─ */}
      <path d="M11 27.5 Q5.5 33 6.5 39" stroke={C} strokeWidth="4.5" strokeLinecap="round" fill="none"/>
      <path d="M25 27.5 Q30.5 33 29.5 39" stroke={C} strokeWidth="4.5" strokeLinecap="round" fill="none"/>
      <rect x="11"   y="35" width="5.5" height="8.5" rx="2.5" fill={CH}/>
      <rect x="19.5" y="35" width="5.5" height="8.5" rx="2.5" fill={CH}/>
      <rect x="11"   y="26.5" width="14" height="10" rx="2.5" fill={C}/>

      {/* ─ neck ─ */}
      <rect x="16.5" y="23.5" width="3" height="4.5" rx="1" fill={C}/>

      {/* ─ head ─ */}
      <circle cx="18" cy="14" r="11" fill={C}/>

      {/* ─ short hair cap ─ */}
      <path d="M7.5 11 Q7.5 2 18 2 Q28.5 2 28.5 11" fill={CH}/>

      {/* ─ face ─ */}
      <ellipse className={styles.eyeLeft}  cx="13.5" cy="13.5" rx="2.7" ry="2.9" fill="white"/>
      <ellipse className={styles.eyeRight} cx="22.5" cy="13.5" rx="2.7" ry="2.9" fill="white"/>
      <circle cx="13.9" cy="13.9" r="1.6" fill={C}/>
      <circle cx="22.9" cy="13.9" r="1.6" fill={C}/>
      <circle cx="13.2" cy="12.6" r="0.6" fill="white" opacity="0.85"/>
      <circle cx="22.2" cy="12.6" r="0.6" fill="white" opacity="0.85"/>
      <path d="M17 18 Q18 19.5 19 18" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" strokeLinecap="round"/>
      <path d="M14 21 Q18 24 22 21" fill="none" stroke="white" strokeWidth="1.2" strokeLinecap="round"/>
    </>
  );
}

// ── Girl ─────────────────────────────────────────────────────────
function FemaleCharacter() {
  return (
    <>
      {/* ─ back layer: arms, dress ─ */}
      <path d="M11.5 28 Q6 33 7 39" stroke={C} strokeWidth="4.5" strokeLinecap="round" fill="none"/>
      <path d="M24.5 28 Q30 33 29 39" stroke={C} strokeWidth="4.5" strokeLinecap="round" fill="none"/>
      <path d="M11.5 27 Q6.5 34.5 7.5 43 H28.5 Q29.5 34.5 24.5 27 Z" fill={C}/>

      {/* ─ side hair (behind head) ─ */}
      <path d="M7 10 Q1.5 19 2.5 30 Q3.5 35.5 6.5 33.5 Q5 24 8.5 15" fill={CH}/>
      <path d="M29 10 Q34.5 19 33.5 30 Q32.5 35.5 29.5 33.5 Q31 24 27.5 15" fill={CH}/>

      {/* ─ neck ─ */}
      <rect x="16.5" y="23.5" width="3" height="4.5" rx="1" fill={C}/>

      {/* ─ head ─ */}
      <circle cx="18" cy="14" r="11" fill={C}/>

      {/* ─ top hair ─ */}
      <path d="M7 10 Q7 1 18 1 Q29 1 29 10" fill={CH}/>

      {/* ─ face ─ */}
      {/* blush */}
      <ellipse cx="10.5" cy="16.5" rx="2.5" ry="1.7" fill="rgba(255,140,140,0.22)"/>
      <ellipse cx="25.5" cy="16.5" rx="2.5" ry="1.7" fill="rgba(255,140,140,0.22)"/>
      {/* lashes */}
      <path d="M11 10.8 Q13.5 9.4 16 10.8" fill="none" stroke={CH} strokeWidth="0.9" strokeLinecap="round"/>
      <path d="M20 10.8 Q22.5 9.4 25 10.8" fill="none" stroke={CH} strokeWidth="0.9" strokeLinecap="round"/>
      {/* eyes */}
      <ellipse className={styles.eyeLeft}  cx="13.5" cy="13.5" rx="2.7" ry="3.1" fill="white"/>
      <ellipse className={styles.eyeRight} cx="22.5" cy="13.5" rx="2.7" ry="3.1" fill="white"/>
      <circle cx="13.9" cy="13.9" r="1.6" fill={C}/>
      <circle cx="22.9" cy="13.9" r="1.6" fill={C}/>
      <circle cx="13.2" cy="12.6" r="0.6" fill="white" opacity="0.85"/>
      <circle cx="22.2" cy="12.6" r="0.6" fill="white" opacity="0.85"/>
      <path d="M17 18 Q18 19.5 19 18" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" strokeLinecap="round"/>
      <path d="M14 21 Q18 24 22 21" fill="none" stroke="white" strokeWidth="1.2" strokeLinecap="round"/>
    </>
  );
}

// ── Generic / other ───────────────────────────────────────────────
function GenericCharacter() {
  return (
    <>
      <path d="M11 27.5 Q5.5 33 6.5 39" stroke={C} strokeWidth="4.5" strokeLinecap="round" fill="none"/>
      <path d="M25 27.5 Q30.5 33 29.5 39" stroke={C} strokeWidth="4.5" strokeLinecap="round" fill="none"/>
      <rect x="11"   y="35" width="5.5" height="8.5" rx="2.5" fill={CH}/>
      <rect x="19.5" y="35" width="5.5" height="8.5" rx="2.5" fill={CH}/>
      <rect x="11"   y="26.5" width="14" height="10" rx="2.5" fill={C}/>
      <rect x="16.5" y="23.5" width="3" height="4.5" rx="1" fill={C}/>
      <circle cx="18" cy="14" r="11" fill={C}/>
      <path d="M7.5 11 Q7.5 2 18 2 Q28.5 2 28.5 11" fill={CH}/>
      <ellipse className={styles.eyeLeft}  cx="13.5" cy="13.5" rx="2.7" ry="2.9" fill="white"/>
      <ellipse className={styles.eyeRight} cx="22.5" cy="13.5" rx="2.7" ry="2.9" fill="white"/>
      <circle cx="13.9" cy="13.9" r="1.6" fill={C}/>
      <circle cx="22.9" cy="13.9" r="1.6" fill={C}/>
      <circle cx="13.2" cy="12.6" r="0.6" fill="white" opacity="0.85"/>
      <circle cx="22.2" cy="12.6" r="0.6" fill="white" opacity="0.85"/>
      <path d="M17 18 Q18 19.5 19 18" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" strokeLinecap="round"/>
      <path d="M14 21 Q18 24 22 21" fill="none" stroke="white" strokeWidth="1.2" strokeLinecap="round"/>
    </>
  );
}

// ── AvatarCharacter ───────────────────────────────────────────────
// Props:
//   gender   — 'male' | 'female' | null/undefined → generic
//   color    — hex background colour
//   size     — circle diameter in px (default 40)
//   className — extra class(es) applied to the outer wrapper div
export default function AvatarCharacter({ gender, color = '#e8ff47', size = 40, className = '' }) {
  return (
    <div
      className={`${styles.wrap} ${className}`}
      style={{ width: size, height: size, background: color }}
    >
      <svg
        viewBox="0 0 36 44"
        xmlns="http://www.w3.org/2000/svg"
        className={styles.svg}
        aria-hidden="true"
      >
        <g className={styles.characterGroup}>
          {gender === 'male'   && <MaleCharacter />}
          {gender === 'female' && <FemaleCharacter />}
          {(!gender || gender === 'other') && <GenericCharacter />}
        </g>
      </svg>
    </div>
  );
}
