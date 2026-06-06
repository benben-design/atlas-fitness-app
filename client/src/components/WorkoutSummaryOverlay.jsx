// client/src/components/WorkoutSummaryOverlay.jsx
import { useEffect, useState, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { fetchStats, fetchStrength } from '../api/progress.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { formatWeight } from '../lib/units.js';
// Lazy — pulls in html2canvas + the share cards; only needed when sharing.
const WorkoutShareSheet = lazy(() => import('./WorkoutShareSheet.jsx'));
import styles from './WorkoutSummaryOverlay.module.css';

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatVolume(kg, unit) {
  const value = unit === 'lbs' ? Math.round(kg * 2.20462) : Math.round(kg);
  return `${value.toLocaleString()} ${unit}`;
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

export default function WorkoutSummaryOverlay({ sets, duration, routineName = null, onContinue }) {
  const { user }       = useAuth();
  const weightUnit     = user?.weight_unit ?? 'kg';

  const [streak,       setStreak]     = useState(null);
  const [prs,          setPrs]        = useState([]);   // [{ exercise_name, weight_kg }]
  const [loading,      setLoading]    = useState(true);
  const [showShare,    setShowShare]  = useState(false);


  // ── Locally computed ────────────────────────────────────────

  const totalVolume = sets.reduce((sum, s) => {
    return sum + (s.weight_kg ? s.weight_kg * s.reps : 0);
  }, 0);

  // Unique exercises with set counts
  const exerciseMap = new Map();
  for (const s of sets) {
    if (!exerciseMap.has(s.exercise_id)) {
      exerciseMap.set(s.exercise_id, { name: s.exercise_name, count: 0 });
    }
    exerciseMap.get(s.exercise_id).count++;
  }
  const exercises = [...exerciseMap.values()];

  // ── Async: streak + PRs ─────────────────────────────────────

  useEffect(() => {
    async function load() {
      try {
        // Unique exercise IDs that have weighted sets
        const weightedIds = [...new Set(
          sets.filter(s => s.weight_kg != null).map(s => s.exercise_id)
        )];

        const [statsRes, ...strengthResponses] = await Promise.all([
          fetchStats(),
          ...weightedIds.map(id => fetchStrength(id)),
        ]);

        // Streak
        const statsJson = await statsRes.json();
        if (statsJson.success) setStreak(statsJson.data.streak);

        // PRs — today's max equals the all-time record means a PR was set
        const newPrs = [];
        for (let i = 0; i < weightedIds.length; i++) {
          const id   = weightedIds[i];
          const json = await strengthResponses[i].json();
          if (!json.success || !json.data.history.length) continue;

          const todayMax = Math.max(
            ...sets.filter(s => s.exercise_id === id && s.weight_kg != null).map(s => s.weight_kg)
          );

          if (json.data.pr !== null && todayMax >= json.data.pr) {
            const name = exerciseMap.get(id)?.name ?? '';
            newPrs.push({ exercise_name: name, weight_kg: todayMax });
          }
        }
        setPrs(newPrs);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────

  return createPortal(
    <div className={styles.overlay}>
      <div className={styles.sheet}>

        {/* ── Close button ────────────────────────────────────── */}
        <button className={styles.closeBtn} onClick={onContinue} aria-label="Close">
          ✕
        </button>

        {/* ── Header ──────────────────────────────────────────── */}
        <div className={styles.header}>
          <div className={styles.checkRing}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className={styles.title}>WORKOUT COMPLETE</h1>
        </div>

        {/* ── Stats row ───────────────────────────────────────── */}
        <div className={styles.statsRow}>
          {duration > 0 && (
            <>
              <div className={styles.statCell}>
                <span className={styles.statValue}>{formatDuration(duration)}</span>
                <span className={styles.statLabel}>DURATION</span>
              </div>
              <div className={styles.statDivider} />
            </>
          )}
          <div className={styles.statCell}>
            <span className={styles.statValue}>{sets.length}</span>
            <span className={styles.statLabel}>SETS</span>
          </div>
          {totalVolume > 0 && (
            <>
              <div className={styles.statDivider} />
              <div className={styles.statCell}>
                <span className={styles.statValue}>{formatVolume(totalVolume, weightUnit)}</span>
                <span className={styles.statLabel}>VOLUME</span>
              </div>
            </>
          )}
        </div>

        {/* ── Exercises ───────────────────────────────────────── */}
        {exercises.length > 0 && (
          <div className={styles.section}>
            <p className={styles.sectionLabel}>EXERCISES</p>
            <div className={styles.exerciseList}>
              {exercises.map(ex => (
                <div key={ex.name} className={styles.exerciseRow}>
                  <span className={styles.exerciseName}>{ex.name}</span>
                  <span className={styles.exerciseSets}>{ex.count} set{ex.count !== 1 ? 's' : ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── PRs ─────────────────────────────────────────────── */}
        {!loading && prs.length > 0 && (
          <div className={styles.section}>
            <p className={styles.sectionLabel}>PERSONAL RECORDS</p>
            <div className={styles.prList}>
              {prs.map(pr => (
                <div key={pr.exercise_name} className={styles.prRow}>
                  <span className={styles.prBadge}>PR</span>
                  <span className={styles.prName}>{pr.exercise_name}</span>
                  <span className={styles.prWeight}>{formatWeight(pr.weight_kg, weightUnit)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Streak ──────────────────────────────────────────── */}
        {!loading && streak != null && (
          <div className={styles.streakRow}>
            <span className={styles.streakIcon}>🔥</span>
            <span className={styles.streakText}>
              {streak > 0
                ? <><strong>{streak}</strong> week streak</>
                : 'Start your streak — come back next week!'}
            </span>
          </div>
        )}

        {/* ── Share ───────────────────────────────────────────── */}
        <button className={styles.shareBtn} onClick={() => setShowShare(true)}>
          SHARE WORKOUT
        </button>

        {/* ── Continue ────────────────────────────────────────── */}
        <button className={styles.continueBtn} onClick={onContinue}>
          CONTINUE
        </button>

      </div>

      {/* ── Share sheet ─────────────────────────────────────────── */}
      {showShare && (
        <Suspense fallback={null}>
          <WorkoutShareSheet
            routineName={routineName}
            date={null}
            duration={duration}
            sets={sets}
            prs={prs}
            streak={streak}
            weightUnit={weightUnit}
            onClose={() => setShowShare(false)}
          />
        </Suspense>
      )}

    </div>,
    document.body
  );
}
