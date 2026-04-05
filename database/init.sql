-- ============================================================
-- FITNESS APP — DATABASE INITIALIZATION SCRIPT
-- Run this once to set up your local PostgreSQL database.
-- ============================================================

-- Create the exercises table
CREATE TABLE IF NOT EXISTS exercises (
  id            SERIAL PRIMARY KEY,
  muscle_group  VARCHAR(100) NOT NULL,   -- e.g. 'chest', 'biceps', 'quads'
  exercise_name VARCHAR(150) NOT NULL,
  description   TEXT,
  difficulty    VARCHAR(20)  DEFAULT 'intermediate', -- 'beginner' | 'intermediate' | 'advanced'
  equipment     VARCHAR(100) DEFAULT 'bodyweight',   -- e.g. 'barbell', 'dumbbell', 'cable'
  created_at    TIMESTAMP    DEFAULT NOW()
);

-- ============================================================
-- INDEXES for fast muscle_group lookups
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_exercises_muscle_group
  ON exercises (muscle_group);

-- ============================================================
-- SEED DATA — one row per muscle group to prove the data flow.
-- Add more rows following the same pattern.
-- ============================================================
INSERT INTO exercises (muscle_group, exercise_name, description, difficulty, equipment)
VALUES
  ('chest',     'Barbell Bench Press',   'Lie flat on a bench, grip a barbell shoulder-width apart, lower it to your mid-chest, then press back up explosively.',            'intermediate', 'barbell'),
  ('back',      'Deadlift',              'Stand with feet hip-width apart, hinge at the hips to grip the bar, then drive through your heels to stand tall with the bar.',  'advanced',     'barbell'),
  ('shoulders', 'Overhead Press',        'Press a barbell or dumbbells from shoulder height straight overhead until arms are fully locked out.',                            'intermediate', 'barbell'),
  ('biceps',    'Barbell Curl',          'Stand upright, grip a barbell at shoulder width with palms up, curl the bar to shoulder height, then lower with control.',       'beginner',     'barbell'),
  ('triceps',   'Tricep Dip',            'Support yourself on parallel bars, lower your body by bending your elbows until your upper arms are parallel, then press up.',   'beginner',     'bodyweight'),
  ('quads',     'Back Squat',            'Bar on upper back, feet shoulder-width apart, descend until thighs are parallel to the floor, drive back up through your heels.','intermediate', 'barbell'),
  ('hamstrings','Romanian Deadlift',     'Hold a barbell at hip height, hinge forward keeping a neutral spine until you feel a deep hamstring stretch, then return.',       'intermediate', 'barbell'),
  ('glutes',    'Hip Thrust',            'Back on a bench, barbell across your hips, drive through your heels to extend your hips fully, squeezing glutes at the top.',    'intermediate', 'barbell'),
  ('calves',    'Standing Calf Raise',   'Stand on a calf-raise machine or step edge, rise onto your toes as high as possible, pause, then lower below the step.',         'beginner',     'machine'),
  ('abs',       'Hanging Leg Raise',     'Hang from a pull-up bar with arms extended, raise your legs to 90° (or higher) keeping them straight, then lower with control.', 'intermediate', 'bodyweight'),
  ('forearms',  'Wrist Curl',            'Rest forearms on a bench, palms up, hold a barbell with a loose grip and curl the wrists upward through a full range.',          'beginner',     'barbell'),
  ('traps',     'Barbell Shrug',         'Hold a barbell in front of your thighs, shrug your shoulders straight up as high as possible, hold briefly, then lower.',        'beginner',     'barbell');
