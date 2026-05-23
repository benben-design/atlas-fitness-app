// client/src/components/StreakShareCard.jsx
//
// Fixed-size social share card (390 × 693 px — 9:16 Instagram Stories ratio).
// Shows a prominent week streak number + a 13-week consistency heatmap.
//
// Props
//   theme        'dark' | 'light' | 'transparent'
//   streak       number | null
//   heatmapData  array | null  — raw rows from GET /api/progress/heatmap
//                               each: { workout_date: string, session_count: number }
//                               null = still loading
//   date         ISO string | null
// ─────────────────────────────────────────────────────────────────────────────

import { forwardRef, useMemo } from 'react';
import styles from './StreakShareCard.module.css';

// ── Theme palette ────────────────────────────────────────────
const THEMES = {
  dark: {
    '--card-bg':      '#0a0a0f',
    '--card-surface': '#12121a',
    '--card-border':  '#2a2a3d',
    '--card-text':    '#f0f0f5',
    '--card-muted':   '#8888aa',
    '--card-accent':  '#e8ff47',
  },
  light: {
    '--card-bg':      '#f4f4ef',
    '--card-surface': '#ffffff',
    '--card-border':  '#dcdcd4',
    '--card-text':    '#0a0a0f',
    '--card-muted':   '#72728a',
    '--card-accent':  '#8fa000',
  },
  transparent: {
    '--card-bg':      'rgba(10, 10, 15, 0.74)',
    '--card-surface': 'rgba(18, 18, 26, 0.58)',
    '--card-border':  'rgba(255, 255, 255, 0.13)',
    '--card-text':    '#f0f0f5',
    '--card-muted':   'rgba(240, 240, 245, 0.52)',
    '--card-accent':  '#e8ff47',
  },
};

// ── Heatmap builder (same logic as ProgressPage) ─────────────

function buildWeeks(data) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayOfWeek = (today.getDay() + 6) % 7; // Monday = 0
  const startDay  = new Date(today);
  startDay.setDate(today.getDate() - dayOfWeek - 12 * 7);

  const map = {};
  for (const d of (data || [])) {
    map[String(d.workout_date).slice(0, 10)] = d.session_count;
  }

  const weeks = [];
  let d = new Date(startDay);
  for (let w = 0; w < 13; w++) {
    const week = [];
    for (let day = 0; day < 7; day++) {
      const key = d.toISOString().slice(0, 10);
      week.push({ count: map[key] ?? 0, isFuture: d > today });
      d.setDate(d.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

function cellBg(cell) {
  if (cell.isFuture) return 'transparent';
  if (cell.count === 0) return 'var(--card-surface)';
  if (cell.count === 1) return 'rgba(232,255,71,0.28)';
  if (cell.count === 2) return 'rgba(232,255,71,0.58)';
  return 'var(--card-accent)';
}

function formatDate(raw) {
  const d = raw ? new Date(raw) : new Date();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

const StreakShareCard = forwardRef(function StreakShareCard(
  { theme = 'dark', streak = null, heatmapData = null, date = null },
  ref
) {
  const palette = THEMES[theme] ?? THEMES.dark;
  const weeks   = useMemo(() => buildWeeks(heatmapData), [heatmapData]);
  const count   = streak ?? 0;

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

      {/* ── Streak hero ──────────────────────────────────────── */}
      <div className={styles.hero}>
        <div className={styles.streakNumber}>{count}</div>
        <div className={styles.streakLabel}>WEEK{count !== 1 ? 'S' : ''} STREAK</div>
        {count === 0 && (
          <div className={styles.streakHint}>Start your streak — work out this week</div>
        )}
      </div>

      {/* ── Separator ────────────────────────────────────────── */}
      <div className={styles.separator} />

      {/* ── Consistency heatmap ──────────────────────────────── */}
      <div className={styles.heatmapSection}>
        <span className={styles.heatmapLabel}>MY CONSISTENCY</span>

        {heatmapData !== null ? (
          <div className={styles.grid}>
            {weeks.map((week, wi) => (
              <div key={wi} className={styles.gridCol}>
                {week.map((cell, di) => (
                  <div
                    key={di}
                    className={styles.gridCell}
                    style={{ background: cellBg(cell) }}
                  />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.heatmapPlaceholder}>
            {[...Array(13)].map((_, wi) => (
              <div key={wi} className={styles.gridCol}>
                {[...Array(7)].map((_, di) => (
                  <div key={di} className={`${styles.gridCell} ${styles.gridCellLoading}`} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Spacer ───────────────────────────────────────────── */}
      <div className={styles.spacer} />

      {/* ── Watermark ────────────────────────────────────────── */}
      <div className={styles.watermark}>
        <div className={styles.watermarkDot} />
        <span className={styles.watermarkText}>Atlas Fitness</span>
        <div className={styles.watermarkDot} />
      </div>

    </div>
  );
});

export default StreakShareCard;
