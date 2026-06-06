// client/src/pages/HomePage.jsx
// ─────────────────────────────────────────────────────────────
// Main landing page.
//  • Hero section with the 3D muscle model
//  • Exercise panel that slides in on muscle click
//  • Start Workout CTA + sheet
// ─────────────────────────────────────────────────────────────
import { useState, useCallback, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { MousePointer, RotateCcw } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import ExercisePanel      from '../components/ExercisePanel.jsx';
import StartWorkoutSheet  from '../components/StartWorkoutSheet.jsx';
import { useExercises }   from '../hooks/useExercises.js';
import { useWorkout }     from '../hooks/useWorkout.js';
import styles from './HomePage.module.css';

// Lazy — MuscleModel pulls in Three.js (~0.8 MB). Deferring it keeps the
// initial bundle (and the auth/sign-in screen) light; the 3D chunk loads
// only when Home actually mounts.
const MuscleModel = lazy(() => import('../components/MuscleModel.jsx'));

// On-brand fallback shown in the (already-sized) model area while the
// Three.js chunk loads — no layout shift, matches the app's lime accent.
function ModelLoading() {
  return (
    <div className={styles.modelLoading} aria-hidden="true">
      <span className={styles.modelSpinner} />
    </div>
  );
}

const SESSION_KEY = 'atlas_active_session';

function getGreeting(name) {
  const h = new Date().getHours();
  const suffix =
    h < 5  ? `Night owl energy, ${name}. Let's get it.`   :
    h < 9  ? `Early bird gains hit different, ${name}.`   :
    h < 12 ? `Morning momentum is real, ${name}.`         :
    h < 14 ? `Midday grind, ${name}. Let's go.`           :
    h < 17 ? `Afternoon power hour, ${name}.`             :
    h < 20 ? `Post-work session? Best decision, ${name}.` :
             `Evening lift, ${name}. Own it.`;
  return suffix;
}

function getSessionMeta() {
  try {
    const session = JSON.parse(localStorage.getItem('atlas_active_session') || 'null');
    const routine = JSON.parse(localStorage.getItem('atlas_active_routine') || 'null');
    const meta    = JSON.parse(localStorage.getItem('atlas_workout_meta')   || 'null');
    const ts      = meta?.savedAt ?? session?.started_at ?? null;
    const date    = ts ? new Date(ts) : null;
    return {
      routineName: routine?.name ?? 'Workout',
      dateStr:     date ? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : null,
      timeStr:     date ? date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : null,
    };
  } catch { return { routineName: 'Workout', dateStr: null, timeStr: null }; }
}

export default function HomePage() {
  const [selectedMuscle, setSelectedMuscle] = useState(null);
  const [sheetOpen, setSheetOpen]           = useState(false);
  const [confirmOpen, setConfirmOpen]       = useState(false);
  const [sessionMeta, setSessionMeta]       = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { startSession, activeSession, discardSession } = useWorkout();

  const hasActiveSession = Boolean(
    activeSession || localStorage.getItem(SESSION_KEY)
  );

  function handleContinueClick() {
    setSessionMeta(getSessionMeta());
    setConfirmOpen(true);
  }

  async function handleDiscard() {
    await discardSession();
    localStorage.removeItem('atlas_active_routine');
    localStorage.removeItem('atlas_workout_meta');
    setConfirmOpen(false);
  }

  // Load exercises whenever selectedMuscle changes
  const { exercises, loading, error } = useExercises(selectedMuscle);

  const handleMuscleClick = useCallback((muscleGroup) => {
    setSelectedMuscle(muscleGroup);
  }, []);

  const handlePanelClose = useCallback(() => {
    setSelectedMuscle(null);
  }, []);

  return (
    <main className={styles.main}>
      {/* ── Hero Section ──────────────────────────────────── */}
      <section className={styles.hero} id="model">
        {/* Background ambient glow */}
        <div className={styles.heroBg} aria-hidden="true">
          <div className={styles.glow} />
        </div>

        {/* Text column */}
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>
            {user ? getGreeting(user.username ?? user.email.split('@')[0]) : 'Interactive Anatomy'}
          </p>
          <h1 className={styles.headline}>
            Train smarter.<br />
            <span className={styles.accent}>Not harder.</span>
          </h1>
          <p className={styles.subtext}>
            Tap a muscle to instantly load targeted exercises.
          </p>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <span className={styles.statNum}>12+</span>
              <span className={styles.statLabel}>Muscle Groups</span>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.stat}>
              <span className={styles.statNum}>100+</span>
              <span className={styles.statLabel}>Exercises</span>
            </div>
          </div>

          {/* ── Start Workout CTA ─────────────────────────────── */}
          <div className={styles.ctaRow}>
            {hasActiveSession && (
              <button
                className={styles.continueCta}
                onClick={handleContinueClick}
              >
                <span className={styles.ctaDot} />
                Continue workout
              </button>
            )}
            <button
              className={styles.startCta}
              onClick={() => setSheetOpen(true)}
            >
              START WORKOUT
              <span className={styles.ctaArrow}>→</span>
            </button>
          </div>
        </div>

        {/* 3D Model column */}
        <div className={styles.modelCol}>
          <div className={styles.modelWrapper} id="muscle-model">
            <Suspense fallback={<ModelLoading />}>
              <MuscleModel onMuscleClick={handleMuscleClick} selectedMuscle={selectedMuscle} controlsEnabled={!sheetOpen} />
            </Suspense>
          </div>
          <p className={styles.modelHint}>
            <span className={styles.modelHintItem}><MousePointer size={10} strokeWidth={2} />Tap a muscle to begin</span>
            <span className={styles.modelHintItem}><RotateCcw size={10} strokeWidth={2} style={{ position: 'relative', top: '-0.25px' }} />Drag to rotate · Scroll to zoom</span>
          </p>
        </div>
      </section>

      {/* ── Exercise Panel (slide-in from right) ──────────── */}
      <ExercisePanel
        muscle={selectedMuscle}
        exercises={exercises}
        loading={loading}
        error={error}
        onClose={handlePanelClose}
      />

      {/* Dim overlay behind the panel */}
      {selectedMuscle && createPortal(
        <div
          className={styles.overlay}
          onClick={handlePanelClose}
          aria-hidden="true"
        />,
        document.body
      )}

      {/* ── Start Workout sheet ────────────────────────────── */}
      {sheetOpen && (
        <StartWorkoutSheet
          onClose={() => setSheetOpen(false)}
          onStartSession={startSession}
          hasActiveSession={hasActiveSession}
        />
      )}

      {/* ── Continue workout confirmation ──────────────────── */}
      {confirmOpen && sessionMeta && createPortal(
        <>
          <div className={styles.confirmOverlay} onClick={() => setConfirmOpen(false)} />
          <div className={styles.confirmSheet}>
            <div className={styles.confirmHandle} />
            <p className={styles.confirmEyebrow}>RESUME WORKOUT</p>
            <p className={styles.confirmName}>{sessionMeta.routineName.toUpperCase()}</p>
            {sessionMeta.dateStr && (
              <p className={styles.confirmTime}>
                {sessionMeta.dateStr}
                {sessionMeta.timeStr && <span> · {sessionMeta.timeStr}</span>}
              </p>
            )}
            <div className={styles.confirmActions}>
              <button
                className={styles.confirmYes}
                onClick={() => {
                  const routine = JSON.parse(localStorage.getItem('atlas_active_routine') || 'null');
                  setConfirmOpen(false);
                  navigate('/workout/active', { state: { routine } });
                }}
              >
                CONTINUE
              </button>
              <button className={styles.confirmDiscard} onClick={handleDiscard}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  <path d="M10 11v6M14 11v6"/>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                </svg>
                Discard Workout
              </button>
              <button className={styles.confirmNo} onClick={() => setConfirmOpen(false)}>
                Keep it for later
              </button>
            </div>
          </div>
        </>,
        document.body
      )}
    </main>
  );
}
