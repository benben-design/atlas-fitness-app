// client/src/components/PhotoWorkoutCard.jsx
//
// Fixed-size share card (390 × 693 px) with a user-selected photo as
// background. Stats appear in a frosted-glass panel at the bottom.
// Uses solid rgba (not backdrop-filter) so html2canvas captures it correctly.
//
// Props
//   photoUrl    string | null  — blob URL from FileReader; null shows placeholder
//   duration    number  (seconds)
//   sets        array   ({ exercise_id, exercise_name, muscle_group, reps, weight_kg })
//   prs         array   ({ exercise_name, weight_kg })
//   weightUnit  'kg' | 'lbs'
//   date        ISO string | null
// ─────────────────────────────────────────────────────────────────────────────

import { forwardRef } from 'react';
import styles from './PhotoWorkoutCard.module.css';

// ── Helpers ──────────────────────────────────────────────────

function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

function formatVolume(totalKg, unit) {
  const value = unit === 'lbs' ? Math.round(totalKg * 2.20462) : Math.round(totalKg);
  return `${value.toLocaleString()} ${unit}`;
}

function formatDate(raw) {
  const d = raw ? new Date(raw) : new Date();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

const PhotoWorkoutCard = forwardRef(function PhotoWorkoutCard(
  { photoUrl = null, duration = 0, sets = [], prs = [], weightUnit = 'kg', date = null },
  ref
) {
  const totalVolume = sets.reduce(
    (sum, s) => sum + (s.weight_kg != null ? s.weight_kg * s.reps : 0),
    0
  );

  const stats = [
    ...(duration > 0      ? [{ label: 'TIME',    value: formatDuration(duration) }] : []),
    { label: 'SETS',    value: sets.length },
    ...(totalVolume > 0   ? [{ label: 'VOLUME',  value: formatVolume(totalVolume, weightUnit) }] : []),
    ...(prs.length > 0    ? [{ label: 'RECORDS', value: prs.length }]               : []),
  ];

  return (
    <div ref={ref} className={styles.card}>

      {/* ── Background ─────────────────────────────────────────── */}
      {photoUrl ? (
        <img src={photoUrl} className={styles.photo} alt="" />
      ) : (
        <div className={styles.placeholder}>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none"
            stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <span className={styles.placeholderText}>Choose a photo</span>
        </div>
      )}

      {/* ── Gradient overlays ──────────────────────────────────── */}
      <div className={styles.gradientTop} />
      <div className={styles.gradientBottom} />

      {/* ── Brand header ───────────────────────────────────────── */}
      <div className={styles.header}>
        <span className={styles.brand}>ATLAS</span>
        <span className={styles.headerDate}>{formatDate(date)}</span>
      </div>

      {/* ── Stats panel (bottom) ───────────────────────────────── */}
      <div className={styles.bottomContent}>
        <div className={styles.statsPanel}>
          {stats.map(stat => (
            <div key={stat.label} className={styles.statCell}>
              <span className={styles.statValue}>{stat.value}</span>
              <span className={styles.statLabel}>{stat.label}</span>
            </div>
          ))}
        </div>
        <div className={styles.watermark}>Atlas Fitness</div>
      </div>

    </div>
  );
});

export default PhotoWorkoutCard;
