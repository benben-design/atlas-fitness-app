// client/src/pages/HomePage.jsx
// ─────────────────────────────────────────────────────────────
// Main landing page.
//  • Hero section with the 3D muscle model
//  • Exercise panel that slides in on muscle click
// ─────────────────────────────────────────────────────────────
import { useState, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import MuscleModel   from '../components/MuscleModel.jsx';
import ExercisePanel from '../components/ExercisePanel.jsx';
import { useExercises } from '../hooks/useExercises.js';
import styles from './HomePage.module.css';

function getGreeting(name) {
  const h = new Date().getHours();
  const period =
    h < 5  ? 'Good night'      :
    h < 12 ? 'Good morning'    :
    h < 17 ? 'Good afternoon'  :
    h < 21 ? 'Good evening'    :
             'Good night';
  return `${period}, ${name}`;
}

export default function HomePage() {
  const [selectedMuscle, setSelectedMuscle] = useState(null);
  const { user } = useAuth();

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
            Click a<br />
            <span className={styles.accent}>Muscle.</span><br />
            Train it.
          </h1>
          <p className={styles.subtext}>
            Explore the human body in 3D. Click any muscle group to
            instantly see targeted exercises pulled straight from your
            database.
          </p>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <span className={styles.statNum}>12+</span>
              <span className={styles.statLabel}>Muscle Groups</span>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.stat}>
              <span className={styles.statNum}>∞</span>
              <span className={styles.statLabel}>Exercises</span>
            </div>
          </div>
        </div>

        {/* 3D Model column */}
        <div className={styles.modelWrapper} id="muscle-model">
          <MuscleModel onMuscleClick={handleMuscleClick} selectedMuscle={selectedMuscle} />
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
      {selectedMuscle && (
        <div
          className={styles.overlay}
          onClick={handlePanelClose}
          aria-hidden="true"
        />
      )}
    </main>
  );
}
