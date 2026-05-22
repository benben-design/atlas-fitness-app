// client/src/components/WorkoutShareCard.jsx
//
// Fixed-size social share card (390 × 693 px — 9:16 Instagram Stories ratio).
// Captured as a PNG by html2canvas; NOT used as a responsive UI element.
//
// Props
//   theme        'dark' | 'light' | 'transparent'
//   routineName  string | null
//   date         ISO string | Date | null  (defaults to today)
//   duration     number  (seconds)
//   sets         array   ({ exercise_id, exercise_name, muscle_group, reps, weight_kg })
//   prs          array   ({ exercise_name, weight_kg })
//   streak       number | null
//   weightUnit   'kg' | 'lbs'
//
// Usage: wrap in a ref and pass to html2canvas(ref.current, { scale: 3 })
// ─────────────────────────────────────────────────────────────────────────────

import { forwardRef } from 'react';
import styles from './WorkoutShareCard.module.css';

// ── Theme palette ────────────────────────────────────────────
const THEMES = {
  dark: {
    '--card-bg':            '#0a0a0f',
    '--card-surface':       '#12121a',
    '--card-border':        '#2a2a3d',
    '--card-text':          '#f0f0f5',
    '--card-muted':         '#8888aa',
    '--card-accent':        '#e8ff47',
    '--card-accent-border': 'rgba(232, 255, 71, 0.35)',
    '--card-pr-bg':         'rgba(232, 255, 71, 0.08)',
  },
  light: {
    '--card-bg':            '#f4f4ef',
    '--card-surface':       '#ffffff',
    '--card-border':        '#dcdcd4',
    '--card-text':          '#0a0a0f',
    '--card-muted':         '#72728a',
    '--card-accent':        '#8fa000',   // darkened lime for white bg legibility
    '--card-accent-border': 'rgba(143, 160, 0, 0.4)',
    '--card-pr-bg':         'rgba(143, 160, 0, 0.08)',
  },
  transparent: {
    '--card-bg':            'rgba(10, 10, 15, 0.74)',
    '--card-surface':       'rgba(18, 18, 26, 0.58)',
    '--card-border':        'rgba(255, 255, 255, 0.13)',
    '--card-text':          '#f0f0f5',
    '--card-muted':         'rgba(240, 240, 245, 0.52)',
    '--card-accent':        '#e8ff47',
    '--card-accent-border': 'rgba(232, 255, 71, 0.35)',
    '--card-pr-bg':         'rgba(232, 255, 71, 0.08)',
  },
};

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
  const val = unit === 'lbs' ? totalKg * 2.20462 : totalKg;
  if (val >= 1000) return `${(val / 1000).toFixed(1)}t`;
  return `${Math.round(val)}${unit}`;
}

function formatWeight(kg, unit) {
  if (kg == null) return '';
  const val = unit === 'lbs' ? Math.round(kg * 2.20462) : kg;
  return `${val} ${unit}`;
}

function formatDate(raw) {
  const d = raw ? new Date(raw) : new Date();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const MAX_EXERCISES = 4;

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

const WorkoutShareCard = forwardRef(function WorkoutShareCard(
  {
    theme       = 'dark',
    routineName = null,
    date        = null,
    duration    = 0,
    sets        = [],
    prs         = [],
    streak      = null,
    weightUnit  = 'kg',
  },
  ref
) {
  const palette = THEMES[theme] ?? THEMES.dark;

  // ── Derived data ─────────────────────────────────────────────
  const totalVolume = sets.reduce(
    (sum, s) => sum + (s.weight_kg != null ? s.weight_kg * s.reps : 0),
    0
  );

  const exerciseMap = new Map();
  const muscleSet   = new Set();
  for (const s of sets) {
    if (!exerciseMap.has(s.exercise_id)) {
      exerciseMap.set(s.exercise_id, { name: s.exercise_name, count: 0 });
    }
    exerciseMap.get(s.exercise_id).count++;
    if (s.muscle_group) muscleSet.add(s.muscle_group);
  }

  const exercises     = [...exerciseMap.values()];
  const muscles       = [...muscleSet];
  const visibleEx     = exercises.slice(0, MAX_EXERCISES);
  const hiddenCount   = exercises.length - MAX_EXERCISES;
  const showVolume    = totalVolume > 0;

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────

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

      {/* ── Title ────────────────────────────────────────────── */}
      <div className={styles.titleSection}>
        <div className={styles.titleMain}>WORKOUT{'\n'}COMPLETE</div>
        {routineName && (
          <div className={styles.titleSub}>{routineName}</div>
        )}
      </div>

      {/* ── Stats strip ──────────────────────────────────────── */}
      <div className={styles.statsRow}>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{formatDuration(duration)}</span>
          <span className={styles.statLabel}>Duration</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{sets.length}</span>
          <span className={styles.statLabel}>Sets</span>
        </div>
        {showVolume && (
          <div className={styles.statCell}>
            <span className={styles.statValue}>{formatVolume(totalVolume, weightUnit)}</span>
            <span className={styles.statLabel}>Volume</span>
          </div>
        )}
      </div>

      {/* ── Exercises ────────────────────────────────────────── */}
      {exercises.length > 0 && (
        <>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionLabel}>Exercises</span>
            <div className={styles.sectionLine} />
          </div>
          <div className={styles.exerciseList}>
            {visibleEx.map(ex => (
              <div key={ex.name} className={styles.exerciseRow}>
                <span className={styles.exerciseName}>{ex.name}</span>
                <span className={styles.exerciseSets}>
                  {ex.count} {ex.count === 1 ? 'set' : 'sets'}
                </span>
              </div>
            ))}
          </div>
          {hiddenCount > 0 && (
            <span className={styles.moreRow}>+ {hiddenCount} more</span>
          )}
        </>
      )}

      {/* ── Personal records ─────────────────────────────────── */}
      {prs.length > 0 && (
        <div className={styles.prSection}>
          {prs.map(pr => (
            <div key={pr.exercise_name} className={styles.prRow}>
              <span className={styles.prBadge}>PR</span>
              <span className={styles.prName}>{pr.exercise_name}</span>
              <span className={styles.prWeight}>{formatWeight(pr.weight_kg, weightUnit)}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Streak ───────────────────────────────────────────── */}
      {streak != null && streak > 0 && (
        <div className={styles.streakRow}>
          <span className={styles.streakIcon}>🔥</span>
          <span className={styles.streakText}>
            <strong>{streak}</strong> week streak
          </span>
        </div>
      )}

      {/* ── Push watermark to bottom ─────────────────────────── */}
      <div className={styles.spacer} />

      {/* ── Muscle group tags ────────────────────────────────── */}
      {muscles.length > 0 && (
        <div className={styles.muscleTags}>
          {muscles.map(m => (
            <span key={m} className={styles.muscleTag}>{m}</span>
          ))}
        </div>
      )}

      {/* ── Watermark ────────────────────────────────────────── */}
      <div className={styles.watermark}>
        <div className={styles.watermarkDot} />
        <span className={styles.watermarkText}>Atlas Fitness</span>
        <div className={styles.watermarkDot} />
      </div>

    </div>
  );
});

export default WorkoutShareCard;
