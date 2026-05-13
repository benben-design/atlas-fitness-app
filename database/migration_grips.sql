-- Migration: grip selection per exercise

-- Add grips array to exercises (null = no picker shown)
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS grips TEXT[];

-- Add chosen grip to routine items
ALTER TABLE user_workout_items ADD COLUMN IF NOT EXISTS grip VARCHAR(20);

-- Seed grips for exercises where grip meaningfully varies
UPDATE exercises SET grips = ARRAY['pronation','supination','neutral'] WHERE exercise_name IN (
  'Barbell Row',
  'Chest-Supported Row',
  'T-Bar Row',
  'Pull-Up',
  'Lat Pulldown',
  'Single-Arm Cable Row',
  'Seated Cable Row',
  'Incline Dumbbell Curl',
  'Cable Curl',
  'Dead Hang',
  'Barbell Curl',
  'Dumbbell Curl'
);

UPDATE exercises SET grips = ARRAY['pronation','supination','neutral','mixed'] WHERE exercise_name IN (
  'Sumo Deadlift'
);

UPDATE exercises SET grips = ARRAY['pronation','supination'] WHERE exercise_name IN (
  'Preacher Curl',
  'Cable Pushdown'
);
