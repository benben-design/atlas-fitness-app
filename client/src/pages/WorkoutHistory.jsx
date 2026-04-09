// client/src/pages/WorkoutHistory.jsx
import { useState, useEffect } from 'react';
import { useAuth }   from '../hooks/useAuth.jsx';
import { authFetch } from '../lib/api.js';
import styles        from './WorkoutHistory.module.css';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-GB', {
    weekday: 'short',
    day:     'numeric',
    month:   'short',
    year:    'numeric',
  });
}

function formatDuration(started, finished) {
  if (!finished) return null;
  const mins = Math.round((new Date(finished) - new Date(started)) / 60000);
  return `${mins} min`;
}

// ─────────────────────────────────────────────────────────────────────────────
// DumbbellIcon — pure CSS inline, no image
// ─────────────────────────────────────────────────────────────────────────────

function DumbbellIcon() {
  const circle = {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    border: '2px solid var(--color-border)',
    flexShrink: 0,
  };
  const bar = {
    width: '40px',
    height: '4px',
    background: 'var(--color-border)',
    borderRadius: '2px',
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
      <div style={circle} />
      <div style={bar} />
      <div style={circle} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Skeleton — 3 loading placeholder cards
// ─────────────────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <>
      {[0, 1, 2].map(i => (
        <div key={i} className={styles.skeletonCard}>
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLineShort} />
        </div>
      ))}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SessionCard
// ─────────────────────────────────────────────────────────────────────────────

function SessionCard({ session }) {
  const [expanded, setExpanded] = useState(false);

  const duration = formatDuration(session.started_at, session.finished_at);

  // Group sets by muscle_group with count
  const muscleCounts = session.sets.reduce((acc, set) => {
    acc[set.muscle_group] = (acc[set.muscle_group] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className={styles.sessionCard}>

      {/* Header row */}
      <div className={styles.sessionHeader}>
        <span className={styles.sessionDate}>{formatDate(session.started_at)}</span>
        {duration
          ? <span className={styles.sessionDuration}>{duration}</span>
          : <span className={styles.inProgress}>In progress</span>
        }
      </div>

      {/* Muscle pills */}
      {Object.keys(muscleCounts).length > 0 && (
        <div className={styles.pillRow}>
          {Object.entries(muscleCounts).map(([muscle, count]) => (
            <span key={muscle} className={styles.pill}>
              {muscle} · {count} {count === 1 ? 'set' : 'sets'}
            </span>
          ))}
        </div>
      )}

      {/* Expand / collapse */}
      {session.sets.length > 0 && (
        <>
          <div className={styles.expandRow}>
            <button
              className={styles.expandBtn}
              onClick={() => setExpanded(e => !e)}
            >
              {expanded ? 'Hide sets ▴' : 'Show sets ▾'}
            </button>
          </div>

          <div className={`${styles.setsWrap} ${expanded ? styles.setsWrapOpen : ''}`}>
            <table className={styles.setsTable}>
              <thead>
                <tr>
                  <th>Exercise</th>
                  <th>Reps</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                {session.sets.map((set, i) => (
                  <tr key={i}>
                    <td>{set.exercise_name}</td>
                    <td>{set.reps}</td>
                    <td>{set.weight_kg != null ? `${set.weight_kg} kg` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// WorkoutHistory
// ─────────────────────────────────────────────────────────────────────────────

export default function WorkoutHistory() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  useEffect(() => {
    authFetch(`/api/workouts/history/${user.id}`)
      .then(r => r.json())
      .then(data => {
        if (data.success) setSessions(data.data);
        else setError('Could not load history');
      })
      .catch(() => setError('Could not load history'))
      .finally(() => setLoading(false));
  }, []);

  // ── Summary stats ──────────────────────────────────────────

  const totalSessions = sessions.length;
  const totalSets     = sessions.reduce((acc, s) => acc + s.sets.length, 0);

  const thisWeek = sessions.filter(s => {
    const diff = Date.now() - new Date(s.started_at).getTime();
    return diff < 7 * 24 * 60 * 60 * 1000;
  }).length;

  const favouriteMuscle = (() => {
    const counts = {};
    sessions.forEach(s => s.sets.forEach(set => {
      counts[set.muscle_group] = (counts[set.muscle_group] || 0) + 1;
    }));
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
  })();

  const stats = [
    { label: 'Total Sessions', value: totalSessions },
    { label: 'Total Sets',     value: totalSets },
    { label: 'This Week',      value: thisWeek },
    { label: 'Top Muscle',     value: favouriteMuscle },
  ];

  // ── Render ────────────────────────────────────────────────

  return (
    <div className={styles.page}>

      {/* Section 1 — Page header */}
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>Workout History</h1>
        <p className={styles.subtitle}>Your last 30 sessions</p>
      </div>

      {/* Section 2 — Stat cards */}
      {!loading && !error && (
        <div className={styles.statsGrid}>
          {stats.map(stat => (
            <div key={stat.label} className={styles.statCard}>
              <div className={styles.statLabel}>{stat.label}</div>
              <div className={styles.statValue}>{stat.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Section 3 — Session list / states */}
      {loading && <Skeleton />}

      {error && !loading && (
        <p className={styles.errorMsg}>Could not load history — please try again</p>
      )}

      {!loading && !error && sessions.length === 0 && (
        <div className={styles.emptyState}>
          <DumbbellIcon />
          <p>No workouts yet</p>
          <span>Click a muscle on the model to get started</span>
        </div>
      )}

      {!loading && !error && sessions.map(s => (
        <SessionCard key={s.session_id} session={s} />
      ))}

    </div>
  );
}
