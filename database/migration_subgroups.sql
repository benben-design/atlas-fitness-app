-- Migration: add muscle_subgroup column and rich seed data

ALTER TABLE exercises ADD COLUMN IF NOT EXISTS muscle_subgroup VARCHAR(100);
UPDATE exercises SET muscle_subgroup = 'whole' WHERE muscle_subgroup IS NULL;

INSERT INTO exercises (muscle_group, muscle_subgroup, exercise_name, description, difficulty, equipment) VALUES

-- CHEST
('chest','upper','Incline Barbell Press','Set bench to 30-45 degrees, grip barbell slightly wider than shoulder-width, lower to upper chest and press explosively.','intermediate','barbell'),
('chest','upper','Incline Dumbbell Fly','Lie on incline bench, hold dumbbells above chest with slight bend in elbows, arc them down and back up in a hugging motion.','intermediate','dumbbell'),
('chest','upper','Low-to-High Cable Fly','Set cables at low position, pull handles upward and inward in an arc, squeezing upper chest at the top.','beginner','cable'),
('chest','lower','Decline Barbell Press','Lie on decline bench, grip barbell shoulder-width, lower to lower chest and press back up.','intermediate','barbell'),
('chest','lower','Weighted Chest Dip','On parallel bars, lean slightly forward, lower until shoulders are below elbows, drive back up.','intermediate','bodyweight'),
('chest','lower','High-to-Low Cable Fly','Set cables high, pull handles downward and inward crossing at hip level, squeezing lower chest.','beginner','cable'),
('chest','whole','Dumbbell Bench Press','Lie flat, press dumbbells from chest level to full arm extension, allowing a full range of motion.','beginner','dumbbell'),
('chest','whole','Push-Up','Hands slightly wider than shoulders, lower chest to floor with a straight body, press back up.','beginner','bodyweight'),
('chest','whole','Cable Crossover','Set cables at mid height, pull handles in a wide arc until hands meet in front of chest.','beginner','cable'),

-- BACK
('back','upper','Barbell Row','Hinge forward 45 degrees, grip barbell overhand, drive elbows back pulling bar to lower ribcage, squeeze shoulder blades.','intermediate','barbell'),
('back','upper','Chest-Supported Row','Lie prone on incline bench, row dumbbells toward hips, keeping chest pressed against pad.','beginner','dumbbell'),
('back','upper','T-Bar Row','Straddle a landmine bar, grip attachment, row toward lower chest squeezing upper back hard.','intermediate','barbell'),
('back','lats','Pull-Up','Hang from bar with overhand grip, pull chest to bar driving elbows down and back.','intermediate','bodyweight'),
('back','lats','Lat Pulldown','Grip bar wide overhand, pull down to upper chest, leading with elbows and arching slightly back.','beginner','machine'),
('back','lats','Single-Arm Cable Row','Set cable at low position, pull handle to hip while rotating torso, full stretch at the bottom.','beginner','cable'),
('back','lower','Hyperextension','Lock feet in hyper bench, lower torso toward floor then extend back to parallel, squeezing glutes.','beginner','bodyweight'),
('back','lower','Good Morning','Bar on upper back, hinge at hips with soft knee bend until torso is near parallel, drive hips forward to stand.','intermediate','barbell'),
('back','whole','Seated Cable Row','Sit tall at cable station, pull handle to navel keeping elbows tight, fully stretch forward between reps.','beginner','cable'),

-- SHOULDERS
('shoulders','front','Front Raise','Hold dumbbells in front of thighs, raise both arms straight to shoulder height, lower with control.','beginner','dumbbell'),
('shoulders','front','Landmine Press','Hold end of barbell at shoulder, press upward in a slight arc, locking out fully overhead.','intermediate','barbell'),
('shoulders','lateral','Lateral Raise','Arms at sides, raise dumbbells out to shoulder height with slight elbow bend, pause at top.','beginner','dumbbell'),
('shoulders','lateral','Cable Lateral Raise','Cable at low position at side, raise arm to shoulder height in a smooth arc, resist on the way down.','beginner','cable'),
('shoulders','rear','Reverse Pec-Deck Fly','Face into pec-deck machine, pull handles back in a wide arc squeezing rear delts at end range.','beginner','machine'),
('shoulders','rear','Face Pull','Set cable at eye level, pull rope to face flaring elbows high, externally rotate at end.','beginner','cable'),
('shoulders','whole','Arnold Press','Start with palms facing you, press dumbbells overhead while rotating palms outward.','intermediate','dumbbell'),
('shoulders','whole','Push Press','Slight knee dip, explode through legs to help drive barbell overhead, lower with control.','advanced','barbell'),

-- BICEPS
('biceps','short_head','Preacher Curl','Rest upper arms on preacher pad, curl barbell or dumbbells to full contraction, lower slowly.','beginner','barbell'),
('biceps','short_head','Concentration Curl','Seated, brace upper arm against inner thigh, curl dumbbell to shoulder, squeeze at top.','beginner','dumbbell'),
('biceps','long_head','Incline Dumbbell Curl','Lie on incline bench, arms hanging straight down, curl dumbbells while keeping upper arm vertical.','beginner','dumbbell'),
('biceps','long_head','Hammer Curl','Hold dumbbells with neutral grip (thumbs up), curl to shoulder height without rotating wrist.','beginner','dumbbell'),
('biceps','whole','EZ-Bar Curl','Use EZ-bar to reduce wrist stress, curl from full extension to full contraction.','beginner','barbell'),
('biceps','whole','Cable Curl','Stand facing low cable, curl handle to shoulder keeping elbows fixed, constant tension throughout.','beginner','cable'),

-- TRICEPS
('triceps','long_head','Overhead Tricep Extension','Hold dumbbell or EZ-bar overhead, lower behind head by bending elbows, extend back up.','intermediate','dumbbell'),
('triceps','long_head','Skull Crusher','Lie on bench, hold EZ-bar above chest, lower to forehead by bending elbows, press back up.','intermediate','barbell'),
('triceps','lateral_head','Cable Pushdown','Set cable high, grip bar overhand, push down until arms are fully extended, elbows stay at sides.','beginner','cable'),
('triceps','lateral_head','Diamond Push-Up','Hands form a diamond shape under chest, lower body then press up, elbows flare back.','beginner','bodyweight'),
('triceps','whole','Close-Grip Bench Press','Narrow grip on barbell, lower to lower chest, drive up keeping elbows tucked to sides.','intermediate','barbell'),

-- QUADS
('quads','outer','Leg Press Narrow Stance','Place feet low and narrow on platform, press to full extension targeting outer quads.','beginner','machine'),
('quads','outer','Bulgarian Split Squat','Rear foot elevated, lower front knee toward floor, drive up through front heel explosively.','advanced','dumbbell'),
('quads','inner','Terminal Knee Extension','Light band behind knee, start with slight bend, fully extend knee squeezing inner quad.','beginner','bodyweight'),
('quads','inner','Hack Squat','Machine hack squat with feet together, descend to full depth, push through heels to extend.','intermediate','machine'),
('quads','whole','Front Squat','Bar in front rack position, high elbows, squat deep, torso stays upright throughout.','advanced','barbell'),
('quads','whole','Leg Extension','Seated on machine, extend legs to full lockout, squeeze quads hard at top, lower slowly.','beginner','machine'),

-- HAMSTRINGS
('hamstrings','upper','Good Morning Hamstring Focus','Bar on upper back, soft knee bend, hinge forward until torso is near horizontal, feel hamstring stretch.','intermediate','barbell'),
('hamstrings','lower','Lying Leg Curl','Face down on machine, curl heels toward glutes through full range, lower with control.','beginner','machine'),
('hamstrings','lower','Seated Leg Curl','Seated machine, curl lower legs down squeezing hamstrings hard, return to start slowly.','beginner','machine'),
('hamstrings','whole','Nordic Hamstring Curl','Anchor feet, lower body forward slowly by extending knees, use hands to catch and return.','advanced','bodyweight'),
('hamstrings','whole','Sumo Deadlift','Wide stance, grip inside legs, push floor away and drive hips through at lockout.','advanced','barbell'),

-- GLUTES
('glutes','upper','Clamshell','Side-lying with knees bent, rotate top knee upward like a clamshell without moving hips.','beginner','bodyweight'),
('glutes','upper','Side-Lying Hip Abduction','Lying on side, raise top leg toward ceiling keeping it straight, lower with control.','beginner','bodyweight'),
('glutes','upper','Cable Hip Abduction','Attach cable to ankle, stand sideways to machine, sweep leg outward against resistance.','beginner','cable'),
('glutes','lower','Glute Bridge','Lying on floor, feet flat, drive hips to ceiling squeezing glutes hard at lockout.','beginner','bodyweight'),
('glutes','lower','Single-Leg Hip Thrust','Same as hip thrust but one leg extended, increases glute activation on working side.','intermediate','bodyweight'),
('glutes','whole','Reverse Lunge','Step back, lower back knee toward floor, drive front heel to return, alternate sides.','beginner','bodyweight'),
('glutes','whole','Cable Pull-Through','Face away from low cable, hinge forward and drive hips forward squeezing glutes at top.','beginner','cable'),

-- CALVES
('calves','gastrocnemius','Standing Calf Raise','Stand on edge of step, rise onto toes as high as possible, lower heel below step for full stretch.','beginner','machine'),
('calves','gastrocnemius','Donkey Calf Raise','Hinge forward with weight on lower back, perform calf raise through maximum range of motion.','intermediate','machine'),
('calves','soleus','Seated Calf Raise','Seated with knees at 90 degrees, place weight on thighs, raise heels high, lower for full stretch.','beginner','machine'),
('calves','soleus','Seated Dumbbell Calf Raise','Seated, dumbbell balanced on knee, raise heel through full range focusing on soleus burn.','beginner','dumbbell'),
('calves','whole','Leg Press Calf Raise','On leg press, push through ball of foot to full plantar flexion, control the negative.','beginner','machine'),
('calves','whole','Jump Rope','Continuous skipping engages both gastrocnemius and soleus through explosive calf contractions.','beginner','bodyweight'),

-- ABS
('abs','upper','Cable Crunch','Kneel at cable, rope behind head, crunch elbows toward knees rounding the spine fully.','beginner','cable'),
('abs','upper','Crunch','Lie on back, hands behind head, curl shoulders off floor contracting upper abs, lower slowly.','beginner','bodyweight'),
('abs','lower','Reverse Crunch','Lie flat, bring knees to chest then curl hips off floor, lower slowly.','beginner','bodyweight'),
('abs','lower','Ab Wheel Rollout','Kneel with ab wheel, roll forward until fully extended, pull back using core only.','advanced','bodyweight'),
('abs','obliques','Russian Twist','Seated with feet off floor, rotate torso side to side touching weight to the floor each rep.','beginner','dumbbell'),
('abs','obliques','Side Plank','Elbow or hand on floor, body in straight line, hold position breathing steadily.','beginner','bodyweight'),
('abs','obliques','Woodchop','Set cable high, pull diagonally across body rotating torso, resist on the return.','beginner','cable'),
('abs','whole','Plank','Forearms and toes on floor, body in straight line, brace entire core, hold for time.','beginner','bodyweight'),
('abs','whole','Dragon Flag','Lie on bench, hold behind head, raise entire body vertical then lower as a rigid board.','advanced','bodyweight'),

-- FOREARMS
('forearms','flexors','Wrist Curl','Forearms resting on bench, palms up, curl wrists upward through full range.','beginner','barbell'),
('forearms','flexors','Reverse Wrist Curl','Same position but palms down, extend wrists upward against resistance.','beginner','barbell'),
('forearms','extensors','Reverse Curl','Overhand grip on barbell, curl from full extension to shoulder height, lower slowly.','beginner','barbell'),
('forearms','extensors','Wrist Roller','Hold bar with rope and weight attached, roll weight up by alternating wrist curls.','beginner','bodyweight'),
('forearms','whole','Farmer Walk','Pick up heavy dumbbells or trap bar, walk for distance keeping wrists neutral, grip tight.','intermediate','dumbbell'),
('forearms','whole','Dead Hang','Hang from pull-up bar as long as possible, builds grip endurance and forearm strength.','beginner','bodyweight'),

-- TRAPS
('traps','upper','Dumbbell Shrug','Hold dumbbells at sides, shrug shoulders straight up as high as possible, hold briefly.','beginner','dumbbell'),
('traps','middle','Face Pull Traps','Cable at eye level, pull rope to face flaring elbows high, works middle and rear traps.','beginner','cable'),
('traps','middle','Prone Y-Raise','Lie face down on incline, raise light dumbbells in a Y shape squeezing mid-traps.','beginner','dumbbell'),
('traps','lower','Scapular Wall Slide','Back against wall, slide arms overhead keeping contact throughout, trains lower traps.','beginner','bodyweight'),
('traps','lower','Straight-Arm Pulldown','Facing high cable, arms straight, pull bar down to thighs squeezing lower traps at bottom.','beginner','cable'),
('traps','whole','Power Clean','Explosive pull from floor to front-rack position, full body but heavy trap recruitment.','advanced','barbell'),
('traps','whole','Rack Pull','Pull barbell from knee height emphasising trap and upper back strength.','advanced','barbell');
