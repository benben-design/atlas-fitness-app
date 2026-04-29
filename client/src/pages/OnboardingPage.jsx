// client/src/pages/OnboardingPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { authFetch } from '../lib/api.js';
import styles from './OnboardingPage.module.css';

// ── Option data ──────────────────────────────────────────────────────────────

const GOALS = [
  { value: 'muscle_gain', icon: '💪', label: 'Muscle Gain',  sub: 'Build size and definition'  },
  { value: 'strength',    icon: '🏋️', label: 'Strength',     sub: 'Get stronger, lift heavier'  },
  { value: 'fat_loss',    icon: '🔥', label: 'Fat Loss',      sub: 'Burn fat, stay lean'          },
];

const EXPERIENCE = [
  { value: 'beginner',     label: 'Beginner',     sub: 'Under 1 year of training' },
  { value: 'intermediate', label: 'Intermediate', sub: '1–3 years'                },
  { value: 'advanced',     label: 'Advanced',     sub: '3+ years'                 },
];

const EQUIPMENT = [
  { value: 'full_gym',   label: 'Full Gym',       sub: 'Barbells, cables, machines, dumbbells' },
  { value: 'dumbbells',  label: 'Dumbbells Only', sub: 'Home setup or limited gym'              },
  { value: 'bodyweight', label: 'Bodyweight',     sub: 'No equipment needed'                    },
];

const PLAN_PREVIEW = {
  beginner:     'a Full Body routine',
  intermediate: 'a Push & Pull split',
  advanced:     'a Push, Pull & Legs split',
};

const EXP_LABEL = {
  beginner:     'beginners',
  intermediate: 'intermediate lifters',
  advanced:     'advanced athletes',
};

const EQUIP_LABEL = {
  full_gym:   'full gym access',
  dumbbells:  'dumbbells',
  bodyweight: 'bodyweight only',
};

// Progress steps (welcome and generating are excluded from the bar)
const PROGRESS_STEPS = ['goal', 'experience', 'equipment', 'generate'];

// ── Component ────────────────────────────────────────────────────────────────

export default function OnboardingPage() {
  const { user, markOnboardingComplete } = useAuth();
  const navigate = useNavigate();

  const [step, setStep]         = useState('welcome');
  const [answers, setAnswers]   = useState({ goal: null, experience: null, equipment: null });
  const [flash, setFlash]       = useState(null); // briefly highlights selected card
  const [error, setError]       = useState(null);

  const progressIdx = PROGRESS_STEPS.indexOf(step);
  const progressPct = progressIdx >= 0 ? (progressIdx / (PROGRESS_STEPS.length - 1)) * 100 : 0;
  const showProgress = progressIdx >= 0;

  // Select a card, flash it, then advance after 200ms
  function choose(field, value, nextStep) {
    setFlash(value);
    setAnswers(prev => ({ ...prev, [field]: value }));
    setTimeout(() => {
      setFlash(null);
      setStep(nextStep);
    }, 200);
  }

  async function finalize(generatePlan) {
    setError(null);
    setStep('generating');
    try {
      const res = await authFetch('/api/onboarding', {
        method: 'PUT',
        body: JSON.stringify({ ...answers, generate_plan: generatePlan }),
      });
      if (!res.ok) throw new Error();
      markOnboardingComplete();
      // Brief pause so "generating" screen feels intentional
      await new Promise(r => setTimeout(r, generatePlan ? 1600 : 500));
      navigate(generatePlan ? '/workouts' : '/', { replace: true });
    } catch {
      setError('Something went wrong. Please try again.');
      setStep('generate');
    }
  }

  const planLabel  = PLAN_PREVIEW[answers.experience] ?? 'a starter routine';
  const expLabel   = EXP_LABEL[answers.experience]    ?? 'your level';
  const equipLabel = EQUIP_LABEL[answers.equipment]   ?? 'your equipment';

  return (
    <div className={styles.page}>
      {/* ── Progress bar ── */}
      {showProgress && (
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
        </div>
      )}

      {/* ── Step content (key forces remount → animation on each step) ── */}
      <div className={styles.content} key={step}>

        {/* Welcome */}
        {step === 'welcome' && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Your coach is ready</div>
            <h1 className={styles.heading}>Hey, {user?.username}.</h1>
            <p className={styles.subtext}>
              Before your first set, I want to ask you a few quick questions.<br />
              Takes less than a minute — and it'll shape everything we do here.
            </p>
            <button className={styles.primaryBtn} onClick={() => setStep('goal')}>
              Let's go →
            </button>
          </div>
        )}

        {/* Goal */}
        {step === 'goal' && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Step 1 of 3</div>
            <h2 className={styles.heading}>What are we<br />training for?</h2>
            <div className={styles.cards}>
              {GOALS.map(opt => (
                <button
                  key={opt.value}
                  className={`${styles.card} ${flash === opt.value ? styles.cardFlash : ''}`}
                  onClick={() => choose('goal', opt.value, 'experience')}
                >
                  <span className={styles.cardIcon}>{opt.icon}</span>
                  <div className={styles.cardText}>
                    <span className={styles.cardLabel}>{opt.label}</span>
                    <span className={styles.cardSub}>{opt.sub}</span>
                  </div>
                  <span className={styles.cardArrow}>›</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Experience */}
        {step === 'experience' && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Step 2 of 3</div>
            <h2 className={styles.heading}>How long have you<br />been lifting?</h2>
            <div className={styles.cards}>
              {EXPERIENCE.map(opt => (
                <button
                  key={opt.value}
                  className={`${styles.card} ${flash === opt.value ? styles.cardFlash : ''}`}
                  onClick={() => choose('experience', opt.value, 'equipment')}
                >
                  <div className={styles.cardText}>
                    <span className={styles.cardLabel}>{opt.label}</span>
                    <span className={styles.cardSub}>{opt.sub}</span>
                  </div>
                  <span className={styles.cardArrow}>›</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Equipment */}
        {step === 'equipment' && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Step 3 of 3</div>
            <h2 className={styles.heading}>What are we<br />working with?</h2>
            <div className={styles.cards}>
              {EQUIPMENT.map(opt => (
                <button
                  key={opt.value}
                  className={`${styles.card} ${flash === opt.value ? styles.cardFlash : ''}`}
                  onClick={() => choose('equipment', opt.value, 'generate')}
                >
                  <div className={styles.cardText}>
                    <span className={styles.cardLabel}>{opt.label}</span>
                    <span className={styles.cardSub}>{opt.sub}</span>
                  </div>
                  <span className={styles.cardArrow}>›</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Generate plan */}
        {step === 'generate' && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Almost there</div>
            <h2 className={styles.heading}>Want me to build<br />your first program?</h2>
            <p className={styles.subtext}>
              Based on what you've told me, I'd put together{' '}
              <strong>{planLabel}</strong> — built for {expLabel} with {equipLabel}.
              You can customize it anytime.
            </p>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.generateBtns}>
              <button className={styles.primaryBtn} onClick={() => finalize(true)}>
                Yes, build it
              </button>
              <button className={styles.ghostBtn} onClick={() => finalize(false)}>
                I'll add exercises myself
              </button>
            </div>
          </div>
        )}

        {/* Generating */}
        {step === 'generating' && (
          <div className={`${styles.step} ${styles.stepCentered}`}>
            <div className={styles.spinner} />
            <p className={styles.generatingText}>Building your program...</p>
          </div>
        )}

      </div>
    </div>
  );
}
