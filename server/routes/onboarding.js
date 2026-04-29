// server/routes/onboarding.js
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import pool from '../db/pool.js';

const router = Router();

// ── Validation sets ──────────────────────────────────────────────────────────

const VALID_GOALS      = new Set(['muscle_gain', 'strength', 'fat_loss']);
const VALID_EXPERIENCE = new Set(['beginner', 'intermediate', 'advanced']);
const VALID_EQUIPMENT  = new Set(['full_gym', 'dumbbells', 'bodyweight']);

// ── PUT /api/onboarding ──────────────────────────────────────────────────────
// Saves goal/experience/equipment, marks onboarding complete, and optionally
// generates starter workout routines.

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

// ── Plan generator ───────────────────────────────────────────────────────────

const EQUIPMENT_TYPES = {
  full_gym:   ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight'],
  dumbbells:  ['dumbbell', 'bodyweight'],
  bodyweight: ['bodyweight'],
};

const GOAL_PARAMS = {
  muscle_gain: { sets: 4, reps: 10, rest_secs: 90  },
  strength:    { sets: 5, reps: 5,  rest_secs: 180 },
  fat_loss:    { sets: 3, reps: 15, rest_secs: 60  },
};

const ROUTINE_DEFS = {
  beginner: [
    { name: 'Full Body', slots: [
      { muscle: 'chest',     n: 1 },
      { muscle: 'back',      n: 1 },
      { muscle: 'quads',     n: 1 },
      { muscle: 'shoulders', n: 1 },
      { muscle: 'core',      n: 1 },
    ]},
  ],
  intermediate: [
    { name: 'Push', slots: [
      { muscle: 'chest',     n: 2 },
      { muscle: 'shoulders', n: 2 },
      { muscle: 'triceps',   n: 1 },
    ]},
    { name: 'Pull', slots: [
      { muscle: 'back',   n: 2 },
      { muscle: 'biceps', n: 2 },
      { muscle: 'core',   n: 1 },
    ]},
  ],
  advanced: [
    { name: 'Push', slots: [
      { muscle: 'chest',     n: 2 },
      { muscle: 'shoulders', n: 2 },
      { muscle: 'triceps',   n: 2 },
    ]},
    { name: 'Pull', slots: [
      { muscle: 'back',   n: 3 },
      { muscle: 'biceps', n: 2 },
    ]},
    { name: 'Legs', slots: [
      { muscle: 'quads',      n: 2 },
      { muscle: 'hamstrings', n: 2 },
      { muscle: 'glutes',     n: 1 },
      { muscle: 'calves',     n: 1 },
    ]},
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
    experience === 'beginner' ? ['beginner', 'intermediate', 'advanced']
    : experience === 'advanced' ? ['advanced', 'intermediate', 'beginner']
    : ['intermediate', 'beginner', 'advanced'];

  const { rows: allExercises } = await pool.query(
    `SELECT id, exercise_name, muscle_group, difficulty
     FROM exercises
     WHERE equipment = ANY($1)`,
    [allowedEquipment],
  );

  // Group by muscle, then sort by preferred difficulty (shuffled within each tier)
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
      `INSERT INTO user_workouts (user_id, name) VALUES ($1, $2) RETURNING id`,
      [userId, def.name],
    );

    let position = 0;
    for (const { muscle, n } of def.slots) {
      const exercises = (byMuscle[muscle] ?? []).slice(0, n);
      for (const ex of exercises) {
        await pool.query(
          `INSERT INTO user_workout_items (workout_id, exercise_id, position, sets, reps, rest_secs)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [routine.id, ex.id, position++, params.sets, params.reps, params.rest_secs],
        );
      }
    }
  }
}

export default router;
