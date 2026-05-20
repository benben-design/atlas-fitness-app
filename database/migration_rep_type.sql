-- Adds rep_type to exercises to distinguish reps-based from duration-based (isometric) exercises.
-- Duration exercises (e.g. Plank) store seconds in the reps column instead of a rep count.

ALTER TABLE exercises
  ADD COLUMN IF NOT EXISTS rep_type VARCHAR(10) NOT NULL DEFAULT 'reps';

ALTER TABLE exercises
  DROP CONSTRAINT IF EXISTS exercises_rep_type_check;

ALTER TABLE exercises
  ADD CONSTRAINT exercises_rep_type_check CHECK (rep_type IN ('reps', 'duration'));

UPDATE exercises
SET rep_type = 'duration'
WHERE exercise_name IN ('Plank', 'Side Plank', 'Dead Hang');
