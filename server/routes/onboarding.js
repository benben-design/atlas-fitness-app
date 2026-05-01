// server/routes/onboarding.js
import { Router }      from 'express';
import { requireAuth } from '../middleware/auth.js';
import pool            from '../db/pool.js';

const router = Router();

const VALID_GOALS      = new Set(['muscle_gain', 'strength', 'fat_loss']);
const VALID_EXPERIENCE = new Set(['beginner', 'intermediate', 'advanced']);
const VALID_EQUIPMENT  = new Set(['full_gym', 'dumbbells', 'bodyweight']);

// ── PUT /api/onboarding ──────────────────────────────────────
router.put('/', requireAuth, async (req, res) => {
  const { goal, experience, equipment, generate_plan } = req.body;

  if (!VALID_GOALS.has(goal) || !VALID_EXPERIENCE.has(experience) || !VALID_EQUIPMENT.has(equipment)) {
    return res.status(400).json({ error: 'Invalid onboarding data.' });
  }

  try {
    await pool.query(
      `UPDATE users SET goal=$1, experience=$2, equipment=$3, onboarding_completed=TRUE WHERE id=$4`,
      [goal, experience, equipment, req.user.id],
    );

    if (generate_plan) {
      await generateWorkoutPlan(req.user.id, goal, experience, equipment);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('onboarding error:', err);
    res.status(500).json({ error: 'Failed to save onboarding data.' });
  }
});

// ── Plan generator ───────────────────────────────────────────

const EQUIPMENT_TYPES = {
  full_gym:   ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight'],
  dumbbells:  ['dumbbell', 'bodyweight'],
  bodyweight: ['bodyweight'],
};

// Sets/reps/rest/RIR per training goal
const GOAL_PARAMS = {
  muscle_gain: { sets: 4, reps: 10, rest_secs: 90,  rir: 2 },
  strength:    { sets: 5, reps: 5,  rest_secs: 180, rir: 3 },
  fat_loss:    { sets: 3, reps: 15, rest_secs: 45,  rir: 2 },
};

// ── Routine blueprints ───────────────────────────────────────
//
// Beginner  → 1× Full Body (3 days/week)
//   Ordered compound-first: legs → hinge → push → pull → core
//
// Intermediate → Push / Pull / Legs (3 dedicated days)
//   Each muscle group trained with proper volume.
//   Legs is NOT optional — it is the most important day.
//
// Advanced → Push / Pull / Legs (higher volume per session)
//   More exercises, more sets, more frequency.
// ─────────────────────────────────────────────────────────────
const ROUTINE_DEFS = {
  beginner: [
    {
      name:        'Full Body',
      description: 'Your foundation. Compound movements — squat, hinge, push, pull, core. 3× a week builds everything.',
      slots: [
        { muscle: 'quads',      n: 1 },
        { muscle: 'hamstrings', n: 1 },
        { muscle: 'chest',      n: 1 },
        { muscle: 'back',       n: 1 },
        { muscle: 'abs',        n: 1 },
      ],
    },
  ],

  intermediate: [
    {
      name:        'Push Day',
      description: 'Chest, shoulders, and triceps — all pressing movements.',
      slots: [
        { muscle: 'chest',     n: 2 },
        { muscle: 'shoulders', n: 2 },
        { muscle: 'triceps',   n: 1 },
      ],
    },
    {
      name:        'Pull Day',
      description: 'Back, traps, and biceps — all pulling movements.',
      slots: [
        { muscle: 'back',   n: 2 },
        { muscle: 'traps',  n: 1 },
        { muscle: 'biceps', n: 2 },
      ],
    },
    {
      name:        'Legs Day',
      description: 'Quads, hamstrings, glutes, and calves — complete lower body. Never skip it.',
      slots: [
        { muscle: 'quads',      n: 2 },
        { muscle: 'hamstrings', n: 2 },
        { muscle: 'glutes',     n: 1 },
        { muscle: 'calves',     n: 1 },
      ],
    },
  ],

  advanced: [
    {
      name:        'Push Day',
      description: 'High-volume chest, shoulders, and triceps. Compound to isolation.',
      slots: [
        { muscle: 'chest',     n: 3 },
        { muscle: 'shoulders', n: 2 },
        { muscle: 'triceps',   n: 2 },
      ],
    },
    {
      name:        'Pull Day',
      description: 'High-volume back, traps, and biceps. Maximum pulling volume.',
      slots: [
        { muscle: 'back',     n: 3 },
        { muscle: 'traps',    n: 1 },
        { muscle: 'biceps',   n: 2 },
        { muscle: 'forearms', n: 1 },
      ],
    },
    {
      name:        'Legs Day',
      description: 'High-volume lower body. Squat, hinge, glute, and calf work.',
      slots: [
        { muscle: 'quads',      n: 3 },
        { muscle: 'hamstrings', n: 2 },
        { muscle: 'glutes',     n: 1 },
        { muscle: 'calves',     n: 1 },
        { muscle: 'abs',        n: 1 },
      ],
    },
  ],
};

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

async function generateWorkoutPlan(userId, goal, experience, equipment) {
  const allowedEquipment = EQUIPMENT_TYPES[equipment] ?? EQUIPMENT_TYPES.full_gym;
  const params           = GOAL_PARAMS[goal]          ?? GOAL_PARAMS.muscle_gain;

  // Preferred difficulty order per experience level
  const diffPref =
    experience === 'beginner'  ? ['beginner', 'intermediate', 'advanced']
    : experience === 'advanced' ? ['advanced', 'intermediate', 'beginner']
    : ['intermediate', 'beginner', 'advanced'];

  const { rows: allExercises } = await pool.query(
    `SELECT id, exercise_name, muscle_group, difficulty
     FROM exercises
     WHERE equipment = ANY($1)`,
    [allowedEquipment],
  );

  // Group by muscle, sort by preferred difficulty (shuffled within each tier)
  const byMuscle = {};
  for (const ex of allExercises) {
    (byMuscle[ex.muscle_group] ??= []).push(ex);
  }
  for (const mg of Object.keys(byMuscle)) {
    byMuscle[mg] = diffPref.flatMap(d =>
      shuffle(byMuscle[mg].filter(e => e.difficulty === d))
    );
  }

  const defs = ROUTINE_DEFS[experience] ?? ROUTINE_DEFS.beginner;

  for (const def of defs) {
    const { rows: [routine] } = await pool.query(
      `INSERT INTO user_workouts (user_id, name, description) VALUES ($1, $2, $3) RETURNING id`,
      [userId, def.name, def.description],
    );

    // Flatten all exercises for this routine into arrays for a single bulk insert
    const exerciseIds = [];
    const positions   = [];
    const setsList    = [];
    const repsList    = [];
    const restList    = [];
    const rirList     = [];

    let pos = 0;
    for (const { muscle, n } of def.slots) {
      for (const ex of (byMuscle[muscle] ?? []).slice(0, n)) {
        exerciseIds.push(ex.id);
        positions.push(pos++);
        setsList.push(params.sets);
        repsList.push(params.reps);
        restList.push(params.rest_secs);
        rirList.push(params.rir);
      }
    }

    if (exerciseIds.length > 0) {
      await pool.query(
        `INSERT INTO user_workout_items
           (workout_id, exercise_id, position, sets, reps, rest_secs, rir)
         SELECT $1, t.exercise_id, t.position, t.sets, t.reps, t.rest_secs, t.rir
         FROM unnest($2::int[], $3::int[], $4::int[], $5::int[], $6::int[], $7::int[])
           AS t(exercise_id, position, sets, reps, rest_secs, rir)`,
        [routine.id, exerciseIds, positions, setsList, repsList, restList, rirList],
      );
    }
  }
}

export default router;
