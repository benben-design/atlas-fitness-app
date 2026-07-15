// client/src/pages/OnboardingPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { authFetch } from '../lib/api.js';
import { ftInToCm } from '../lib/units.js';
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

const GENDERS = [
  { value: 'male',   label: 'Male'   },
  { value: 'female', label: 'Female' },
  { value: 'other',  label: 'Other'  },
];

const AVATAR_COLORS = [
  '#e8ff47', '#00e5ff', '#ff4d94', '#b14dff',
  '#ff7a00', '#00e676', '#ff3d3d', '#4d94ff',
];

// ── Program configs ──────────────────────────────────────────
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

const PROGRESS_STEPS = ['birthday', 'goal', 'experience', 'equipment', 'profile', 'generate'];

// Minimum age below which we advise against structured gym training.
const MIN_RECOMMENDED_AGE = 14;

// Computes whole-year age from a 'YYYY-MM-DD' date string. Returns NaN if invalid.
function ageFromDob(dobStr) {
  const birth = new Date(dobStr);
  if (isNaN(birth.getTime())) return NaN;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

// ── Shared choice step (goal / experience / equipment) ───────

function ChoiceStep({ eyebrow, heading, options, field, nextStep, flash, onChoose }) {
  return (
    <div className={styles.step}>
      <div className={styles.eyebrow}>{eyebrow}</div>
      <h2 className={styles.heading}>{heading}</h2>
      <div className={styles.cards}>
        {options.map(opt => (
          <button
            key={opt.value}
            className={`${styles.card} ${flash === opt.value ? styles.cardFlash : ''}`}
            onClick={() => onChoose(field, opt.value, nextStep)}
          >
            {opt.icon && <span className={styles.cardIcon}>{opt.icon}</span>}
            <div className={styles.cardText}>
              <span className={styles.cardLabel}>{opt.label}</span>
              <span className={styles.cardSub}>{opt.sub}</span>
            </div>
            <span className={styles.cardArrow}>›</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Component ────────────────────────────────────────────────

export default function OnboardingPage() {
  const { user, markOnboardingComplete, patchUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep]       = useState('welcome');
  const [answers, setAnswers] = useState({ goal: null, experience: null, equipment: null });
  const [flash, setFlash]     = useState(null);
  const [error, setError]     = useState(null);

  // ── Profile step state ───────────────────────────────────
  const [gender,      setGender]      = useState(null);
  const [dob,         setDob]         = useState('');
  const [weightVal,   setWeightVal]   = useState('');
  const [weightUnit,  setWeightUnit]  = useState('kg');
  const [heightVal,   setHeightVal]   = useState('');
  const [heightFt,    setHeightFt]    = useState('');
  const [heightIn,    setHeightIn]    = useState('');
  const [heightUnit,  setHeightUnit]  = useState('cm');
  const [avatarColor, setAvatarColor] = useState('#e8ff47');
  const [savingProfile,  setSavingProfile]  = useState(false);
  const [profileErrors,  setProfileErrors]  = useState({});
  const [showAgeGate,    setShowAgeGate]    = useState(false);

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

  // ── Profile step: switch height unit with conversion ────
  function switchHeightUnit(newUnit) {
    if (newUnit === heightUnit) return;
    if (newUnit === 'ft') {
      const cm = parseFloat(heightVal);
      if (!isNaN(cm) && cm > 0) {
        const { ft, in: ins } = { ft: Math.floor(cm / 2.54 / 12), in: Math.round((cm / 2.54) % 12) };
        setHeightFt(String(ft));
        setHeightIn(String(ins));
      }
    } else {
      const cm = ftInToCm(heightFt, heightIn);
      if (cm > 0) setHeightVal(String(cm));
    }
    setHeightUnit(newUnit);
  }

  // ── Birthday step: validate DOB + run the under-14 advisory gate ──
  function submitBirthday(skipAgeGate = false) {
    if (!dob) {
      setProfileErrors(p => ({ ...p, dob: 'Please enter your date of birth.' }));
      return;
    }

    // Age advisory — gym training under 14 isn't recommended, but the user decides.
    const age = ageFromDob(dob);
    if (!skipAgeGate && Number.isFinite(age) && age < MIN_RECOMMENDED_AGE) {
      setShowAgeGate(true);
      return;
    }

    setProfileErrors(p => ({ ...p, dob: null }));

    // Persist DOB right away so it survives even if the later profile step is
    // skipped. Best-effort + non-blocking — saveProfile re-sends it at step 5.
    authFetch('/api/profile', {
      method:          'PUT',
      body:            JSON.stringify({ date_of_birth: dob }),
      noSessionExpiry: true,
    }).catch(() => { /* non-critical — re-sent at the profile step */ });

    setStep('goal');
  }

  async function saveProfile() {
    const errs = {};
    if (!gender) errs.gender = 'Please select your gender.';
    if (!weightVal || parseFloat(weightVal) <= 0)
      errs.weight = 'Please enter your body weight.';
    if (heightUnit === 'cm' && (!heightVal || parseFloat(heightVal) <= 0))
      errs.height = 'Please enter your height.';
    if (heightUnit === 'ft' && (!heightFt || parseFloat(heightFt) <= 0))
      errs.height = 'Please enter your height.';
    if (Object.keys(errs).length > 0) { setProfileErrors(errs); return; }
    setProfileErrors({});

    setSavingProfile(true);
    try {
      const body = { avatar_color: avatarColor, weight_unit: weightUnit };
      if (gender)              body.gender = gender;
      if (dob)                 body.date_of_birth = dob;
      if (weightVal)           body.body_weight_kg = weightUnit === 'lbs'
        ? parseFloat(weightVal) / 2.20462
        : parseFloat(weightVal);
      if (heightUnit === 'cm' && heightVal)
        body.height_cm = parseFloat(heightVal);
      if (heightUnit === 'ft' && (heightFt || heightIn))
        body.height_cm = ftInToCm(heightFt, heightIn);

      const res = await authFetch('/api/profile', {
        method:          'PUT',
        body:            JSON.stringify(body),
        noSessionExpiry: true,
      });
      if (res.ok) {
        patchUser({ avatar_color: avatarColor, weight_unit: weightUnit });
      }
    } catch { /* non-critical — continue regardless */ }
    setSavingProfile(false);
    setStep('generate');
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

  const config = PLAN_CONFIGS[answers.experience];
  const scheme = config?.scheme[answers.goal];
  const bio    = config?.bio[answers.goal];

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
            <button className={styles.primaryBtn} onClick={() => setStep('birthday')}>
              Let's go →
            </button>
          </div>
        )}

        {/* ── Birthday / age ── */}
        {step === 'birthday' && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Step 1 of 5</div>
            <h2 className={styles.heading}>When's your<br />birthday?</h2>
            <p className={styles.subtext}>
              We use this to tailor your training — and to make sure the gym is
              the right place for you right now.
            </p>

            <div className={styles.profileSection}>
              <input
                className={`${styles.profileDateInput} ${profileErrors.dob ? styles.profileInputError : ''}`}
                type="date"
                value={dob}
                max={new Date().toISOString().slice(0, 10)}
                onChange={e => { setDob(e.target.value); setProfileErrors(p => ({ ...p, dob: null })); }}
              />
              {profileErrors.dob && <span className={styles.profileFieldError}>{profileErrors.dob}</span>}
            </div>

            <button className={styles.primaryBtn} onClick={() => submitBirthday()}>
              Continue →
            </button>
          </div>
        )}

        {/* ── Goal ── */}
        {step === 'goal' && (
          <ChoiceStep
            eyebrow="Step 2 of 5"
            heading={<>What are we<br />training for?</>}
            options={GOALS}
            field="goal"
            nextStep="experience"
            flash={flash}
            onChoose={choose}
          />
        )}

        {/* ── Experience ── */}
        {step === 'experience' && (
          <ChoiceStep
            eyebrow="Step 3 of 5"
            heading={<>How long have you<br />been lifting?</>}
            options={EXPERIENCE}
            field="experience"
            nextStep="equipment"
            flash={flash}
            onChoose={choose}
          />
        )}

        {/* ── Equipment ── */}
        {step === 'equipment' && (
          <ChoiceStep
            eyebrow="Step 4 of 5"
            heading={<>What are we<br />working with?</>}
            options={EQUIPMENT}
            field="equipment"
            nextStep="profile"
            flash={flash}
            onChoose={choose}
          />
        )}

        {/* ── Profile ── */}
        {step === 'profile' && (
          <div className={styles.step}>
            <div className={styles.eyebrow}>Step 5 of 5</div>
            <h2 className={styles.heading}>One last thing.</h2>
            <p className={styles.subtext}>Help us personalise your experience.</p>

            <div className={styles.profileForm}>

              {/* Avatar colour */}
              <div className={styles.profileSection}>
                <span className={styles.profileLabel}>Avatar colour</span>
                <div className={styles.colorGrid}>
                  {AVATAR_COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      className={`${styles.colorCircle} ${avatarColor === c ? styles.colorCircleActive : ''}`}
                      style={{ background: c }}
                      onClick={() => setAvatarColor(c)}
                      aria-label={c}
                    />
                  ))}
                </div>
              </div>

              {/* Gender */}
              <div className={styles.profileSection}>
                <span className={styles.profileLabel}>Gender</span>
                <div className={styles.genderRow}>
                  {GENDERS.map(g => (
                    <button
                      key={g.value}
                      type="button"
                      className={`${styles.genderBtn} ${gender === g.value ? styles.genderBtnActive : ''} ${profileErrors.gender ? styles.genderBtnError : ''}`}
                      onClick={() => { setGender(prev => prev === g.value ? null : g.value); setProfileErrors(p => ({ ...p, gender: null })); }}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                {profileErrors.gender && <span className={styles.profileFieldError}>{profileErrors.gender}</span>}
              </div>

              {/* Body weight */}
              <div className={styles.profileSection}>
                <span className={styles.profileLabel}>Body weight</span>
                <div className={styles.profileInputRow}>
                  <input
                    className={`${styles.profileNumberInput} ${profileErrors.weight ? styles.profileInputError : ''}`}
                    type="number"
                    inputMode="decimal"
                    min="20"
                    max="600"
                    step="0.5"
                    placeholder="—"
                    value={weightVal}
                    onChange={e => { setWeightVal(e.target.value); setProfileErrors(p => ({ ...p, weight: null })); }}
                  />
                  <div className={styles.unitToggle}>
                    <button
                      type="button"
                      className={`${styles.unitBtn} ${weightUnit === 'kg' ? styles.unitBtnActive : ''}`}
                      onClick={() => setWeightUnit('kg')}
                    >kg</button>
                    <button
                      type="button"
                      className={`${styles.unitBtn} ${weightUnit === 'lbs' ? styles.unitBtnActive : ''}`}
                      onClick={() => setWeightUnit('lbs')}
                    >lbs</button>
                  </div>
                </div>
                {profileErrors.weight && <span className={styles.profileFieldError}>{profileErrors.weight}</span>}
              </div>

              {/* Height */}
              <div className={styles.profileSection}>
                <span className={styles.profileLabel}>Height</span>
                <div className={styles.profileInputRow}>
                  {heightUnit === 'cm' ? (
                    <input
                      className={`${styles.profileNumberInput} ${profileErrors.height ? styles.profileInputError : ''}`}
                      type="number"
                      inputMode="decimal"
                      min="50"
                      max="300"
                      step="1"
                      placeholder="—"
                      value={heightVal}
                      onChange={e => { setHeightVal(e.target.value); setProfileErrors(p => ({ ...p, height: null })); }}
                    />
                  ) : (
                    <div className={styles.ftInRow}>
                      <input
                        className={`${styles.profileNumberInputSm} ${profileErrors.height ? styles.profileInputError : ''}`}
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="9"
                        placeholder="ft"
                        value={heightFt}
                        onChange={e => { setHeightFt(e.target.value); setProfileErrors(p => ({ ...p, height: null })); }}
                      />
                      <span className={styles.ftInSep}>ft</span>
                      <input
                        className={styles.profileNumberInputSm}
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="11"
                        placeholder="in"
                        value={heightIn}
                        onChange={e => setHeightIn(e.target.value)}
                      />
                      <span className={styles.ftInSep}>in</span>
                    </div>
                  )}
                  <div className={styles.unitToggle}>
                    <button
                      type="button"
                      className={`${styles.unitBtn} ${heightUnit === 'cm' ? styles.unitBtnActive : ''}`}
                      onClick={() => switchHeightUnit('cm')}
                    >cm</button>
                    <button
                      type="button"
                      className={`${styles.unitBtn} ${heightUnit === 'ft' ? styles.unitBtnActive : ''}`}
                      onClick={() => switchHeightUnit('ft')}
                    >ft</button>
                  </div>
                </div>
                {profileErrors.height && <span className={styles.profileFieldError}>{profileErrors.height}</span>}
              </div>

            </div>

            <div className={styles.generateBtns}>
              <button
                className={styles.primaryBtn}
                onClick={() => saveProfile()}
                disabled={savingProfile}
              >
                {savingProfile ? 'Saving…' : 'Continue →'}
              </button>
              <button className={styles.ghostBtn} onClick={() => setStep('generate')}>
                Skip for now
              </button>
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

      {/* ── Age advisory gate (under 14) ──────────────────────────────── */}
      {showAgeGate && (
        <div className={styles.gateOverlay} role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
          <div className={styles.gateCard}>
            <div className={styles.gateBadge}>14</div>
            <h2 id="age-gate-title" className={styles.gateTitle}>Maybe in a few years</h2>
            <p className={styles.gateBody}>
              Looks like you're under 14. Structured gym training usually isn't
              recommended before then — growing bodies are still developing, and
              heavy lifting can put real strain on bones and joints that aren't
              quite ready yet.
            </p>
            <p className={styles.gateBody}>
              The best thing right now is to move, play sports, and have fun
              staying active. Atlas will be right here when you're ready. 💪
            </p>
            <div className={styles.gateActions}>
              <button
                type="button"
                className={styles.gatePrimary}
                onClick={() => setShowAgeGate(false)}
              >
                I'll come back later
              </button>
              <button
                type="button"
                className={styles.gateGhost}
                onClick={() => { setShowAgeGate(false); submitBirthday(true); }}
              >
                Continue anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
