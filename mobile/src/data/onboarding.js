// mobile/src/data/onboarding.js
// ─────────────────────────────────────────────────────────────
// Option data and program configs, copied unchanged from client/src/pages/OnboardingPage.jsx.
// GENDERS and AVATAR_COLORS are shared with the Profile page. Text that contains an en or em
// dash on the web uses the escapes \u2013 / \u2014, so this file holds no dash characters
// while the displayed text stays identical.
// ─────────────────────────────────────────────────────────────

// ── Option data ──────────────────────────────────────────────

export const GOALS = [
  { value: 'muscle_gain', icon: '💪', label: 'Muscle Gain', sub: 'Build size and definition'  },
  { value: 'strength',    icon: '🏋️', label: 'Strength',    sub: 'Get stronger, lift heavier' },
  { value: 'fat_loss',    icon: '🔥', label: 'Fat Loss',     sub: 'Burn fat, stay lean'        },
];

export const EXPERIENCE = [
  { value: 'beginner',     label: 'Beginner',     sub: 'Under 1 year of training' },
  { value: 'intermediate', label: 'Intermediate', sub: '1\u20133 years'           },
  { value: 'advanced',     label: 'Advanced',     sub: '3+ years'                 },
];

export const EQUIPMENT = [
  { value: 'full_gym',   label: 'Full Gym',       sub: 'Barbells, cables, machines, dumbbells' },
  { value: 'dumbbells',  label: 'Dumbbells Only', sub: 'Home setup or limited gym'              },
  { value: 'bodyweight', label: 'Bodyweight',     sub: 'No equipment needed'                    },
];

export const GENDERS = [
  { value: 'male',   label: 'Male'   },
  { value: 'female', label: 'Female' },
  { value: 'other',  label: 'Other'  },
];

export const AVATAR_COLORS = [
  '#e8ff47', '#00e5ff', '#ff4d94', '#b14dff',
  '#ff7a00', '#00e676', '#ff3d3d', '#4d94ff',
];

// ── Program configs ──────────────────────────────────────────
export const PLAN_CONFIGS = {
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
      strength:    'Squat, hinge, push, pull \u2014 the four patterns that build real strength. Simple and effective.',
      fat_loss:    'Full body every session. More muscles working = more calories burned. The most efficient start.',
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
      muscle_gain: '4 sets × 10\u201312 reps  ·  90s rest',
      strength:    '5 sets × 3\u20135 reps  ·  4 min rest',
      fat_loss:    '4 sets × 12\u201315 reps  ·  60s rest',
    },
    bio: {
      muscle_gain: 'High-volume PPL. More exercises, more sets, more growth \u2014 for athletes who can handle the load.',
      strength:    'Compound-focused, high intensity. Periodisation-ready with full recovery built in.',
      fat_loss:    'High-volume PPL with short rest periods. Retain every pound of muscle while dropping fat fast.',
    },
  },
};

export const PROGRESS_STEPS = ['birthday', 'goal', 'experience', 'equipment', 'profile', 'generate'];
