// server/routes/routines.js
// ─────────────────────────────────────────────────────────────
// My Workouts — saved workout routines (playlist-style).
//
//  GET    /api/routines                           → list user's workouts
//  POST   /api/routines                           → create new workout
//  GET    /api/routines/templates                 → starter templates
//  POST   /api/routines/from-template/:tplId      → create workout from template
//  GET    /api/routines/:id                       → workout detail + items + superset_groups
//  PUT    /api/routines/:id                       → rename / update description
//  DELETE /api/routines/:id                       → delete workout (cascades items)
//  POST   /api/routines/:id/duplicate             → copy workout + items
//  POST   /api/routines/:id/items                 → add exercise to workout
//  PUT    /api/routines/:id/items/:itemId         → update item defaults (incl. superset_group_id)
//  DELETE /api/routines/:id/items/:itemId         → remove item from workout
//  PATCH  /api/routines/:id/items/reorder         → bulk-update positions
//  POST   /api/routines/:id/supersets             → create a superset group
//  PUT    /api/routines/:id/supersets/:groupId    → update superset rest_secs
//  DELETE /api/routines/:id/supersets/:groupId    → delete superset group (items become regular)
//
// All routes are protected by requireAuth.
// ─────────────────────────────────────────────────────────────
import { Router }      from 'express';
import pool            from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// ─────────────────────────────────────────────────────────────
// Static starter templates
// ─────────────────────────────────────────────────────────────
const TEMPLATES = [
  {
    id:          'push',
    name:        'Push Day',
    description: 'Chest, shoulders, triceps — pressing movements',
    slots:       [
      { muscle: 'chest',     limit: 2 },
      { muscle: 'shoulders', limit: 2 },
      { muscle: 'triceps',   limit: 2 },
    ],
  },
  {
    id:          'pull',
    name:        'Pull Day',
    description: 'Back and biceps — pulling movements',
    slots:       [
      { muscle: 'back',    limit: 3 },
      { muscle: 'biceps',  limit: 2 },
    ],
  },
  {
    id:          'legs',
    name:        'Leg Day',
    description: 'Quads, hamstrings, glutes, calves',
    slots:       [
      { muscle: 'quads',      limit: 2 },
      { muscle: 'hamstrings', limit: 2 },
      { muscle: 'glutes',     limit: 1 },
      { muscle: 'calves',     limit: 1 },
    ],
  },
  {
    id:          'full-body',
    name:        'Full Body',
    description: 'Hit every major muscle group in one session',
    slots:       [
      { muscle: 'chest',      limit: 1 },
      { muscle: 'back',       limit: 1 },
      { muscle: 'shoulders',  limit: 1 },
      { muscle: 'quads',      limit: 1 },
      { muscle: 'hamstrings', limit: 1 },
      { muscle: 'biceps',     limit: 1 },
    ],
  },
];

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

// Resolve template slots → flat array of { id, exercise_name }
// Queries run in parallel — one per muscle group.
async function resolveTemplateItems(slots) {
  const results = await Promise.all(
    slots.map(({ muscle, limit }) =>
      pool.query(
        `SELECT id, exercise_name
           FROM exercises
          WHERE muscle_group = $1
          ORDER BY id
          LIMIT $2`,
        [muscle, limit],
      )
    )
  );
  return results.flatMap(r => r.rows);
}

// ─────────────────────────────────────────────────────────────
// GET /api/routines
// ─────────────────────────────────────────────────────────────

router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         w.id,
         w.name,
         w.description,
         w.created_at,
         w.updated_at,
         COUNT(i.id)::int AS item_count
       FROM user_workouts w
       LEFT JOIN user_workout_items i ON i.workout_id = w.id
       WHERE w.user_id = $1
       GROUP BY w.id
       ORDER BY w.updated_at DESC`,
      [req.user.id],
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/routines error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/routines
// ─────────────────────────────────────────────────────────────

router.post('/', async (req, res) => {
  const { name, description = null } = req.body;

  if (!name?.trim()) {
    return res.status(400).json({ success: false, error: 'name is required' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO user_workouts (user_id, name, description)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, created_at, updated_at`,
      [req.user.id, name.trim(), description],
    );
    res.status(201).json({ success: true, data: { ...rows[0], item_count: 0 } });
  } catch (err) {
    console.error('POST /api/routines error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/routines/templates
// Must be declared BEFORE /:id to avoid being matched as an ID.
// ─────────────────────────────────────────────────────────────

router.get('/templates', (_req, res) => {
  res.json({
    success: true,
    data:    TEMPLATES.map(({ id, name, description }) => ({ id, name, description })),
  });
});

// ─────────────────────────────────────────────────────────────
// POST /api/routines/from-template/:tplId
// Items are bulk-inserted with a single unnest statement.
// ─────────────────────────────────────────────────────────────

router.post('/from-template/:tplId', async (req, res) => {
  const template = TEMPLATES.find(t => t.id === req.params.tplId);
  if (!template) {
    return res.status(404).json({ success: false, error: 'Template not found' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: [workout] } = await client.query(
      `INSERT INTO user_workouts (user_id, name, description)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, created_at, updated_at`,
      [req.user.id, template.name, template.description],
    );

    const exercises = await resolveTemplateItems(template.slots);

    if (exercises.length > 0) {
      const ids       = exercises.map(e => e.id);
      const positions = exercises.map((_, i) => i);
      await client.query(
        `INSERT INTO user_workout_items (workout_id, exercise_id, position)
         SELECT $1, t.exercise_id, t.position
         FROM unnest($2::int[], $3::int[]) AS t(exercise_id, position)`,
        [workout.id, ids, positions],
      );
    }

    await client.query('COMMIT');
    res.status(201).json({
      success: true,
      data:    { ...workout, item_count: exercises.length },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/routines/from-template error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/routines/:id
// All three queries run in parallel after ownership is confirmed.
// ─────────────────────────────────────────────────────────────

router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const { rows: [workout] } = await pool.query(
      `SELECT id, name, description, created_at, updated_at
         FROM user_workouts
        WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );

    if (!workout) {
      return res.status(404).json({ success: false, error: 'Workout not found' });
    }

    const [itemsRes, supersetsRes] = await Promise.all([
      pool.query(
        `SELECT
           i.id,
           i.exercise_id,
           e.exercise_name,
           e.muscle_group,
           e.equipment,
           i.position,
           i.sets,
           i.reps,
           i.rir,
           i.weight_kg,
           i.rest_secs,
           i.notes,
           i.superset_group_id,
           i.grip,
           e.grips,
           e.rep_type
         FROM user_workout_items i
         JOIN exercises e ON e.id = i.exercise_id
         WHERE i.workout_id = $1
         ORDER BY i.position ASC`,
        [id],
      ),
      pool.query(
        `SELECT id, rest_secs FROM superset_groups WHERE workout_id = $1 ORDER BY id ASC`,
        [id],
      ),
    ]);

    res.json({
      success: true,
      data: { ...workout, items: itemsRes.rows, superset_groups: supersetsRes.rows },
    });
  } catch (err) {
    console.error(`GET /api/routines/${id} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// PUT /api/routines/:id
// ─────────────────────────────────────────────────────────────

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;

  if (name !== undefined && !name?.trim()) {
    return res.status(400).json({ success: false, error: 'name cannot be empty' });
  }

  try {
    const { rows: [workout] } = await pool.query(
      `UPDATE user_workouts
          SET name        = COALESCE($3, name),
              description = COALESCE($4, description),
              updated_at  = NOW()
        WHERE id = $1 AND user_id = $2
        RETURNING id, name, description, created_at, updated_at`,
      [id, req.user.id, name?.trim() ?? null, description ?? null],
    );

    if (!workout) {
      return res.status(404).json({ success: false, error: 'Workout not found' });
    }

    res.json({ success: true, data: workout });
  } catch (err) {
    console.error(`PUT /api/routines/${id} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/routines/:id
// ─────────────────────────────────────────────────────────────

router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const { rowCount } = await pool.query(
      `DELETE FROM user_workouts WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );

    if (rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Workout not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(`DELETE /api/routines/${id} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/routines/:id/duplicate
// Items are bulk-copied with a single INSERT ... SELECT statement.
// ─────────────────────────────────────────────────────────────

router.post('/:id/duplicate', async (req, res) => {
  const { id } = req.params;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: [original] } = await client.query(
      `SELECT id, name, description FROM user_workouts WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );
    if (!original) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Workout not found' });
    }

    const { rows: [copy] } = await client.query(
      `INSERT INTO user_workouts (user_id, name, description)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, created_at, updated_at`,
      [req.user.id, `${original.name} (copy)`, original.description],
    );

    // Copy superset groups, building old→new ID map
    const { rows: oldSupersets } = await client.query(
      `SELECT id, rest_secs FROM superset_groups WHERE workout_id = $1 ORDER BY id`,
      [id],
    );

    const oldSgIds = [];
    const newSgIds = [];
    for (const sg of oldSupersets) {
      const { rows: [{ id: newId }] } = await client.query(
        `INSERT INTO superset_groups (workout_id, rest_secs) VALUES ($1, $2) RETURNING id`,
        [copy.id, sg.rest_secs],
      );
      oldSgIds.push(sg.id);
      newSgIds.push(newId);
    }

    // Copy items with remapped superset_group_ids, rir, and grip preserved
    const { rowCount: itemCount } = await client.query(
      `WITH sg_map (old_id, new_id) AS (
         SELECT * FROM unnest($3::int[], $4::int[])
       )
       INSERT INTO user_workout_items
         (workout_id, exercise_id, position, sets, reps, weight_kg, rest_secs, notes, rir, grip, superset_group_id)
       SELECT $2, i.exercise_id, i.position, i.sets, i.reps, i.weight_kg, i.rest_secs, i.notes, i.rir, i.grip,
              m.new_id
         FROM user_workout_items i
         LEFT JOIN sg_map m ON i.superset_group_id = m.old_id
        WHERE i.workout_id = $1
        ORDER BY i.position`,
      [id, copy.id, oldSgIds, newSgIds],
    );

    await client.query('COMMIT');
    res.status(201).json({ success: true, data: { ...copy, item_count: itemCount } });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`POST /api/routines/${id}/duplicate error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/routines/:id/items
// Ownership check, insert, updated_at touch, and exercise
// enrichment all happen in a single CTE — one round-trip.
// ─────────────────────────────────────────────────────────────

router.post('/:id/items', async (req, res) => {
  const { id } = req.params;
  const {
    exercise_id,
    sets      = 3,
    reps      = 10,
    rir       = null,
    weight_kg = null,
    rest_secs = 60,
    notes     = null,
    grip      = null,
  } = req.body;

  if (!exercise_id) {
    return res.status(400).json({ success: false, error: 'exercise_id is required' });
  }

  try {
    const { rows } = await pool.query(
      `WITH inserted AS (
         INSERT INTO user_workout_items
           (workout_id, exercise_id, position, sets, reps, rir, weight_kg, rest_secs, notes, grip)
         SELECT
           w.id, $2,
           COALESCE((SELECT MAX(position) + 1 FROM user_workout_items WHERE workout_id = w.id), 0),
           $3, $4, $5, $6, $7, $8, $9
         FROM user_workouts w
         WHERE w.id = $1 AND w.user_id = $10
         RETURNING id, exercise_id, position, sets, reps, rir, weight_kg, rest_secs, notes, grip
       ), touched AS (
         -- A data-modifying CTE always runs, even when the insert matched no routine, so it
         -- carries its own ownership check (it used to touch any user's routine).
         UPDATE user_workouts SET updated_at = NOW() WHERE id = $1 AND user_id = $10
       )
       SELECT
         i.id, i.exercise_id, e.exercise_name, e.muscle_group, e.equipment,
         i.position, i.sets, i.reps, i.rir, i.weight_kg, i.rest_secs, i.notes, i.grip, e.rep_type
       FROM inserted i
       JOIN exercises e ON e.id = i.exercise_id`,
      [id, exercise_id, sets, reps, rir, weight_kg, rest_secs, notes, grip, req.user.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Workout not found' });
    }

    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(`POST /api/routines/${id}/items error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// PUT /api/routines/:id/items/:itemId
// ─────────────────────────────────────────────────────────────

// A field present in the body is written as sent, null included (null clears a nullable
// column). A field absent from the body is left unchanged. Before, every value column used
// COALESCE, so a null was ignored and RIR, weight and notes could never be cleared.
// Values are checked by the database as before (e.g. the rir 0-20 CHECK, the superset FK);
// null is accepted only for nullable columns.
const ITEM_FIELDS = [
  // [body key, SQL cast, nullable]
  ['sets',              'integer', false],
  ['reps',              'integer', false],
  ['rir',               'integer', true],
  ['weight_kg',         'numeric', true],
  ['rest_secs',         'integer', false],
  ['notes',             'text',    true],
  ['superset_group_id', 'integer', true],
  ['grip',              'varchar', true],
];

router.put('/:id/items/:itemId', async (req, res) => {
  const { id, itemId } = req.params;
  const body = req.body ?? {};

  const params = [itemId, id, req.user.id];
  const assignments = [];
  for (const [key, cast, nullable] of ITEM_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(body, key)) continue;
    const value = body[key];
    if (value === null && !nullable) {
      return res.status(400).json({ success: false, error: `${key} cannot be null` });
    }
    params.push(value);
    assignments.push(`${key} = $${params.length}::${cast}`);
  }
  // Nothing to change: a no-op assignment still checks ownership and returns the item.
  if (assignments.length === 0) assignments.push('sets = i.sets');

  try {
    // A superset group must belong to this routine (which the user owns). The foreign key
    // alone accepted any user's group.
    const groupId = body.superset_group_id;
    if (groupId !== undefined && groupId !== null) {
      const { rowCount: groupOk } = await pool.query(
        `SELECT 1
           FROM superset_groups sg
           JOIN user_workouts w ON w.id = sg.workout_id
          WHERE sg.id = $1::integer AND w.id = $2 AND w.user_id = $3`,
        [groupId, id, req.user.id],
      );
      if (groupOk === 0) {
        return res.status(400).json({ success: false, error: 'superset_group_id does not belong to this routine' });
      }
    }

    const { rows: [item] } = await pool.query(
      `UPDATE user_workout_items AS i
          SET ${assignments.join(',\n              ')}
         FROM user_workouts w
        WHERE i.id = $1
          AND i.workout_id = w.id
          AND w.id = $2
          AND w.user_id = $3
        RETURNING i.id, i.exercise_id, i.position, i.sets, i.reps, i.rir,
                  i.weight_kg, i.rest_secs, i.notes, i.superset_group_id, i.grip`,
      params,
    );

    if (!item) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    await pool.query(
      `UPDATE user_workouts SET updated_at = NOW() WHERE id = $1`,
      [id],
    );

    res.json({ success: true, data: item });
  } catch (err) {
    console.error(`PUT /api/routines/${id}/items/${itemId} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/routines/:id/items/:itemId
// ─────────────────────────────────────────────────────────────

router.delete('/:id/items/:itemId', async (req, res) => {
  const { id, itemId } = req.params;

  try {
    const { rowCount } = await pool.query(
      `DELETE FROM user_workout_items i
         USING user_workouts w
         WHERE i.id = $1
           AND i.workout_id = w.id
           AND w.id = $2
           AND w.user_id = $3`,
      [itemId, id, req.user.id],
    );

    if (rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    await pool.query(
      `UPDATE user_workouts SET updated_at = NOW() WHERE id = $1`,
      [id],
    );

    res.json({ success: true });
  } catch (err) {
    console.error(`DELETE /api/routines/${id}/items/${itemId} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// PATCH /api/routines/:id/items/reorder
// ─────────────────────────────────────────────────────────────

router.patch('/:id/items/reorder', async (req, res) => {
  const { id } = req.params;
  const { orderedIds } = req.body;

  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ success: false, error: 'orderedIds array is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rowCount } = await client.query(
      `SELECT 1 FROM user_workouts WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );
    if (rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Workout not found' });
    }

    await client.query(
      `UPDATE user_workout_items AS t
          SET position = s.pos
         FROM (
           SELECT
             unnest($1::int[])                                   AS id,
             generate_series(0, array_length($1::int[], 1) - 1) AS pos
         ) AS s
        WHERE t.id = s.id AND t.workout_id = $2`,
      [orderedIds, id],
    );

    await client.query(
      `UPDATE user_workouts SET updated_at = NOW() WHERE id = $1`,
      [id],
    );

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`PATCH /api/routines/${id}/items/reorder error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/routines/:id/supersets
// ─────────────────────────────────────────────────────────────

router.post('/:id/supersets', async (req, res) => {
  const { id } = req.params;
  const { rest_secs = 60 } = req.body;

  try {
    const { rowCount } = await pool.query(
      `SELECT 1 FROM user_workouts WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );
    if (rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Workout not found' });
    }

    const { rows: [group] } = await pool.query(
      `INSERT INTO superset_groups (workout_id, rest_secs)
       VALUES ($1, $2)
       RETURNING id, rest_secs`,
      [id, rest_secs],
    );

    res.status(201).json({ success: true, data: group });
  } catch (err) {
    console.error(`POST /api/routines/${id}/supersets error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// PUT /api/routines/:id/supersets/:groupId
// ─────────────────────────────────────────────────────────────

router.put('/:id/supersets/:groupId', async (req, res) => {
  const { id, groupId } = req.params;
  const { rest_secs } = req.body;

  if (rest_secs === undefined) {
    return res.status(400).json({ success: false, error: 'rest_secs is required' });
  }

  try {
    const { rowCount } = await pool.query(
      `UPDATE superset_groups sg
          SET rest_secs = $1
         FROM user_workouts w
        WHERE sg.id = $2
          AND sg.workout_id = w.id
          AND w.id = $3
          AND w.user_id = $4`,
      [rest_secs, groupId, id, req.user.id],
    );

    if (rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Superset group not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(`PUT /api/routines/${id}/supersets/${groupId} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/routines/:id/supersets/:groupId
// Member items revert to regular exercises via ON DELETE SET NULL.
// ─────────────────────────────────────────────────────────────

router.delete('/:id/supersets/:groupId', async (req, res) => {
  const { id, groupId } = req.params;

  try {
    const { rowCount } = await pool.query(
      `DELETE FROM superset_groups sg
         USING user_workouts w
         WHERE sg.id = $1
           AND sg.workout_id = w.id
           AND w.id = $2
           AND w.user_id = $3`,
      [groupId, id, req.user.id],
    );

    if (rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Superset group not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(`DELETE /api/routines/${id}/supersets/${groupId} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

export default router;
