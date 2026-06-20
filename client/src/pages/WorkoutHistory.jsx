// client/src/pages/WorkoutHistory.jsx
import { useState, useEffect, lazy, Suspense } from 'react';
import { useAuth }           from '../hooks/useAuth.jsx';
import { authFetch }         from '../lib/api.js';
import { formatWeight }      from '../lib/units.js';
// Lazy — pulls in html2canvas + the share cards; only needed when sharing.
const WorkoutShareSheet = lazy(() => import('../components/WorkoutShareSheet.jsx'));
import styles                from './WorkoutHistory.module.css';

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
  const mins = Math.round((new Date(finished) - new Date(started)) / 60000) + 15;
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

function SessionCard({ session, onDelete, onShare, weightUnit }) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const rawSecs  = session.finished_at
    ? Math.round((new Date(session.finished_at) - new Date(session.started_at)) / 1000)
    : null;
  const isLoggedAsDone = rawSecs !== null && rawSecs < 60;
  const duration = isLoggedAsDone ? null : formatDuration(session.started_at, session.finished_at);

  async function handleDelete(e) {
    e.stopPropagation();
    if (!window.confirm('Delete this workout and all its sets?')) return;
    setDeleting(true);
    try {
      const res  = await authFetch(`/api/workouts/sessions/${session.session_id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) onDelete(session.session_id);
    } finally {
      setDeleting(false);
    }
  }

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
        <div className={styles.sessionHeaderRight}>
          {!isLoggedAsDone && (duration
            ? <span className={styles.sessionDuration}>{duration}</span>
            : <span className={styles.inProgress}>In progress</span>
          )}
          {session.finished_at && (
            <button
              className={styles.shareBtn}
              onClick={e => { e.stopPropagation(); onShare(session); }}
              aria-label="Share session"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                <polyline points="16 6 12 2 8 6" />
                <line x1="12" y1="2" x2="12" y2="15" />
              </svg>
            </button>
          )}
          <button
            className={styles.deleteBtn}
            onClick={handleDelete}
            disabled={deleting}
            aria-label="Delete session"
          >
            {deleting ? (
              <span className={styles.deletingDot}>···</span>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            )}
          </button>
        </div>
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
                  <th>Weight ({weightUnit})</th>
                </tr>
              </thead>
              <tbody>
                {session.sets.map((set, i) => (
                  <tr key={i}>
                    <td>{set.exercise_name}</td>
                    <td>{set.reps}</td>
                    <td>{set.weight_kg != null ? formatWeight(set.weight_kg, weightUnit) : '—'}</td>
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

export default function WorkoutHistory({ isTabActive }) {
  const { user }     = useAuth();
  const weightUnit   = user?.weight_unit ?? 'kg';
  const [sessions,       setSessions]       = useState([]);
  const [weekCount,      setWeekCount]       = useState(null);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(null);
  const [sharingSession, setSharingSession] = useState(null);
  function loadHistory(silent = false) {
    if (!silent) setLoading(true);
    authFetch('/api/workouts/history')
      .then(r => r.json())
      .then(data => {
        if (data.success) setSessions(data.data);
        else if (!silent) setError('Could not load history');
      })
      .catch(() => { if (!silent) setError('Could not load history'); })
      .finally(() => { if (!silent) setLoading(false); });
  }

  // "This Week" is sourced from the progress stats endpoint so it stays in sync
  // with the Progress page (calendar week, finished sessions only).
  function loadWeekCount() {
    authFetch('/api/progress/stats')
      .then(r => r.json())
      .then(data => { if (data.success) setWeekCount(data.data.thisWeek); })
      .catch(() => {});
  }

  useEffect(() => { loadHistory(); loadWeekCount(); }, []);

  useEffect(() => {
    if (isTabActive) { loadHistory(true); loadWeekCount(); }
  }, [isTabActive]);

  // ── Summary stats ──────────────────────────────────────────

  const totalSessions = sessions.length;
  const totalSets     = sessions.reduce((acc, s) => acc + s.sets.length, 0);

  // Sourced from /api/progress/stats to match the Progress page exactly.
  const thisWeek = weekCount ?? 0;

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
          <span>Hit START WORKOUT on the home screen to log your first session</span>
        </div>
      )}

      {!loading && !error && sessions.length > 0 && (
        <div className={styles.sessionList}>
          {sessions.map(s => (
            <SessionCard
              key={s.session_id}
              session={s}
              weightUnit={weightUnit}
              onDelete={id => setSessions(prev => prev.filter(s => s.session_id !== id))}
              onShare={session => setSharingSession(session)}
            />
          ))}
        </div>
      )}

      {sharingSession && (() => {
        // Sessions created via "Log as Done" finish in under 10s (just API round-trips).
        // Treat anything under 60s as instant-log and suppress the duration stat.
        const rawSecs = Math.round(
          (new Date(sharingSession.finished_at) - new Date(sharingSession.started_at)) / 1000
        ) + 15 * 60;
        return (
          <Suspense fallback={null}>
            <WorkoutShareSheet
              date={sharingSession.started_at}
              duration={rawSecs >= 60 ? rawSecs : 0}
              sets={sharingSession.sets}
              prs={[]}
              streak={null}
              weightUnit={weightUnit}
              onClose={() => setSharingSession(null)}
            />
          </Suspense>
        );
      })()}

    </div>
  );
}
