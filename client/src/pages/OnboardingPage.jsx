// client/src/pages/OnboardingPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { authFetch } from '../lib/api.js';
import styles from './OnboardingPage.module.css';

// ── Option data ──────────────────────────────────────────────

const GOALS = [
  { value: 'muscle_gain', icon: '💪', label: 'Muscle Gain', sub: 'Build size and definition'  },
  { value: 'strength',    icon: '🏋️', label: 'Strength',    sub: 'Get stronger, lift heavier' },
  { value: 'fat_loss',    icon: '🔥', label: 'Fat Loss',     sub: 'Burn fat, stay lean'        },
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

// ── Program configs — drives the generate-step preview ──────
// Each entry tells the user exactly what they'll get and why.
const PLAN_CONFIGS = {
  beginner: {
    split:    'Full Body Program',
    routines: ['Full Body'],
    scheme: {
      muscle_gain: '3 sets × 10 reps  ·  90s rest',
      strength:    '4 sets × 5 reps  ·  3 min rest',
      fat_loss:    '3 sets × 15 reps  ·  45s rest',
    },
    bio: {
      muscle_gain: "Compound lifts, progressive overload. The fastest way to build size when you're starting out.",
      strength:    "Squat, hinge, push, pull — the four patterns that build real strength. Simple and effective.",
      fat_loss:    "Full body every session. More muscles working = more calories burned. The most efficient start.",
    },
  },
  intermediate: {
    split:    'Push / Pull / Legs',
    routines: ['Push Day', 'Pull Day', 'Legs Day'],
    scheme: {
      muscle_gain: '4 sets × 10 reps  ·  90s rest',
      strength:    '5 sets × 5 reps  ·  3 min rest',
      fat_loss:    '3 sets × 12 reps  ·  60s rest',
    },
    bio: {
      muscle_gain: 'The gold standard hypertrophy split. Each muscle group gets dedicated volume and full recovery.',
      strength:    'Heavy compounds across three focused sessions. The proven path to intermediate strength gains.',
      fat_loss:    'High-frequency training with metabolic conditioning. Burn fat without touching your muscle.',
    },
  },
  advanced: {
    split:    'Push / Pull / Legs',
    routines: ['Push Day', 'Pull Day', 'Legs Day'],
    scheme: {
      muscle_gain: '4 sets × 10–12 reps  ·  90s rest',
      strength:    '5 sets × 3–5 reps  ·  4 min rest',
      fat_loss:    '4 sets × 12–15 reps  ·  60s rest',
    },
    bio: {
      muscle_gain: 'High-volume PPL. More exercises, more sets, more growth — for athletes who can handle the load.',
      strength:    'Compound-focused, high intensity. Periodisation-ready with full recovery built in.',
      fat_loss:    'High-volume PPL with short rest periods. Retain every pound of muscle while dropping fat fast.',
    },
  },
};

const PROGRESS_STEPS = ['goal', 'experience', 'equipment', 'generate'];

// ── Component ────────────────────────────────────────────────

export default function OnboardingPage() {
  const { user, markOnboardingComplete } = useAuth();
  const navigate = useNavigate();

  const [step, setStep]       = useState('welcome');
  const [answers, setAnswers] = useState({ goal: null, experience: null, equipment: null });
  const [flash, setFlash]     = useState(null);
  const [error, setError]     = useState(null);

  const progressIdx = PROGRESS_STEPS.indexOf(step);
  const progressPct = progressIdx >= 0 ? (progressIdx / (PROGRESS_STEPS.length - 1)) * 100 : 0;
  const showProgress = progressIdx >= 0;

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
      await new Promise(r => setTimeout(r, generatePlan ? 1600 : 500));
      navigate(
        generatePlan ? '/workouts' : '/',
        { replace: true, state: generatePlan ? { newPlan: true } : undefined }
      );
    } catch {
      setError('Something went wrong. Please try again.');
      setStep('generate');
    }
  }

  // Derive current program config from answers
  const config  = PLAN_CONFIGS[answers.experience];
  const scheme  = config?.scheme[answers.goal];
  const bio     = config?.bio[answers.goal];

  return (
    <div className={styles.page}>
      {showProgress && (
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
        </div>
      )}

      <div className={styles.content} key={step}>

        {/* ── Welcome ── */}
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

        {/* ── Goal ── */}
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

        {/* ── Experience ── */}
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

        {/* ── Equipment ── */}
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

        {/* ── Generate plan ── */}
        {step === 'generate' && config && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Almost there</div>
            <h2 className={styles.heading}>Here's your<br />program.</h2>

            <div className={styles.programCard}>
              <div className={styles.programSplit}>{config.split}</div>

              <div className={styles.routineChips}>
                {config.routines.map(r => (
                  <span key={r} className={styles.routineChip}>{r}</span>
                ))}
              </div>

              <div className={styles.programScheme}>{scheme}</div>
              <p className={styles.programBio}>{bio}</p>
            </div>

            {error && <p className={styles.error}>{error}</p>}

            <div className={styles.generateBtns}>
              <button className={styles.primaryBtn} onClick={() => finalize(true)}>
                Build it →
              </button>
              <button className={styles.ghostBtn} onClick={() => finalize(false)}>
                I'll start empty
              </button>
            </div>
          </div>
        )}

        {/* ── Generating ── */}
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
