// client/src/pages/HomePage.jsx
// ─────────────────────────────────────────────────────────────
// Main landing page.
//  • Hero section with the 3D muscle model
//  • Exercise panel that slides in on muscle click
//  • Start Workout CTA + sheet
// ─────────────────────────────────────────────────────────────
import { useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import MuscleModel        from '../components/MuscleModel.jsx';
import ExercisePanel      from '../components/ExercisePanel.jsx';
import StartWorkoutSheet  from '../components/StartWorkoutSheet.jsx';
import { useExercises }   from '../hooks/useExercises.js';
import { useWorkout }     from '../hooks/useWorkout.js';
import styles from './HomePage.module.css';

const SESSION_KEY = 'fitcore_active_session';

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

export default function HomePage() {
  const [selectedMuscle, setSelectedMuscle] = useState(null);
  const [sheetOpen, setSheetOpen]           = useState(false);
  const { user } = useAuth();
  const { startSession, activeSession } = useWorkout();

  const hasActiveSession = Boolean(
    activeSession || sessionStorage.getItem(SESSION_KEY)
  );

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
                onClick={() => setSheetOpen(true)}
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
            <MuscleModel onMuscleClick={handleMuscleClick} selectedMuscle={selectedMuscle} />
          </div>
          <p className={styles.modelHint}>
            <span>✦ Tap a muscle to begin</span>
            <span>⟳ Drag to rotate · Scroll to zoom</span>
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
    </main>
  );
}
