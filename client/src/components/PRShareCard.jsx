// client/src/components/PRShareCard.jsx
//
// Fixed-size social share card (390 × 693 px — 9:16 Instagram Stories ratio).
// Dedicated to a single personal record. Captured as a PNG by html2canvas.
//
// Props
//   theme        'dark' | 'light' | 'transparent'
//   exerciseName string
//   weightKg     number  (always kg — formatted per weightUnit for display)
//   weightUnit   'kg' | 'lbs'
//   date         ISO string | Date | null  (defaults to today)
//
// Usage: wrap in a ref and pass to captureCard(ref.current)
// ─────────────────────────────────────────────────────────────────────────────

import { forwardRef } from 'react';
import styles from './PRShareCard.module.css';

// ── Theme palette ────────────────────────────────────────────
const THEMES = {
  dark: {
    '--card-bg':           '#0a0a0f',
    '--card-surface':      '#12121a',
    '--card-border':       '#2a2a3d',
    '--card-text':         '#f0f0f5',
    '--card-muted':        '#8888aa',
    '--card-accent':       '#e8ff47',
    '--card-accent-dim':   'rgba(232, 255, 71, 0.12)',
    '--card-badge-text':   '#0a0a0f',
  },
  light: {
    '--card-bg':           '#f4f4ef',
    '--card-surface':      '#ffffff',
    '--card-border':       '#dcdcd4',
    '--card-text':         '#0a0a0f',
    '--card-muted':        '#72728a',
    '--card-accent':       '#8fa000',
    '--card-accent-dim':   'rgba(143, 160, 0, 0.10)',
    '--card-badge-text':   '#ffffff',
  },
  transparent: {
    '--card-bg':           'rgba(10, 10, 15, 0.74)',
    '--card-surface':      'rgba(18, 18, 26, 0.58)',
    '--card-border':       'rgba(255, 255, 255, 0.13)',
    '--card-text':         '#f0f0f5',
    '--card-muted':        'rgba(240, 240, 245, 0.52)',
    '--card-accent':       '#e8ff47',
    '--card-accent-dim':   'rgba(232, 255, 71, 0.12)',
    '--card-badge-text':   '#0a0a0f',
  },
};

// ── Helpers ──────────────────────────────────────────────────
function formatDate(raw) {
  const d = raw ? new Date(raw) : new Date();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatWeight(kg, unit) {
  if (kg == null) return '—';
  const val = unit === 'lbs' ? Math.round(kg * 2.20462) : kg;
  return `${val} ${unit}`;
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

const PRShareCard = forwardRef(function PRShareCard(
  {
    theme        = 'dark',
    exerciseName = '',
    weightKg     = null,
    weightUnit   = 'kg',
    date         = null,
  },
  ref
) {
  const palette = THEMES[theme] ?? THEMES.dark;

  return (
    <div ref={ref} className={styles.card} style={palette}>

      {/* ── Scan-grid texture ─────────────────────────────────── */}
      <div className={styles.gridTexture} />

      {/* ── Decorative lime corner ────────────────────────────── */}
      <div className={styles.cornerAccent} />

      {/* ── Header ───────────────────────────────────────────── */}
      <div className={styles.header}>
        <span className={styles.brand}>ATLAS</span>
        <span className={styles.headerDate}>{formatDate(date)}</span>
      </div>

      {/* ── Lime accent line ─────────────────────────────────── */}
      <div className={styles.accentLine} />

      {/* ── Hero ─────────────────────────────────────────────── */}
      <div className={styles.hero}>

        {/* Hexagon badge */}
        <div className={styles.badgeWrap}>
          {/* Outer glow ring — same hex shape, accent-dim fill */}
          <svg viewBox="0 0 87 100" className={styles.badgeGlow} aria-hidden="true">
            <polygon points="43.5,0 87,25 87,75 43.5,100 0,75 0,25" fill="var(--card-accent-dim)" />
          </svg>
          {/* Badge fill */}
          <svg viewBox="0 0 87 100" className={styles.badgeSvg} aria-hidden="true">
            <polygon points="43.5,0 87,25 87,75 43.5,100 0,75 0,25" fill="var(--card-accent)" />
          </svg>
          <span className={styles.badgeText}>PR</span>
        </div>

        {/* Weight — dominant number */}
        <div className={styles.weightDisplay}>{formatWeight(weightKg, weightUnit)}</div>

        {/* Thin separator */}
        <div className={styles.separator} />

        {/* Exercise name */}
        <div className={styles.exerciseName}>{exerciseName}</div>

        {/* Label */}
        <div className={styles.prLabel}>Personal Record</div>

      </div>

      {/* ── Watermark ────────────────────────────────────────── */}
      <div className={styles.watermark}>
        <div className={styles.watermarkDot} />
        <span className={styles.watermarkText}>Atlas Fitness</span>
        <div className={styles.watermarkDot} />
      </div>

    </div>
  );
});

export default PRShareCard;
