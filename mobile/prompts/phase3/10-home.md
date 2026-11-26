# Step 10 - Home, exercise panel, add to workout, start workout sheet, mini preview

## Goal
Home is complete: greeting and stats, continue a saved workout, start a workout from the
sheet, tap a muscle to browse its exercises and add one to a routine.

## Read first
- `client/src/pages/HomePage.jsx`, `client/src/components/ExercisePanel.jsx`,
  `AddToWorkoutSheet.jsx`, `StartWorkoutSheet.jsx`, `MusclePreview.jsx`, and their CSS
  modules.
- Checklist 4.4, 4.6, 4.7, and the last item of 4.5 (mini preview).
- `KNOWN_BUGS.md` #4, #9, #10 (ported as is).
- Current RN: `MuscleModel` and the temporary Home from step 09, the shared `Sheet`, the input
  pieces and `ExerciseDetailSheet` from step 04, `useExercises`, `useWorkout` from step 05.

## Build
1. Home per 4.4: the 7 greetings by time of day, headline, subtext, stats, "Continue workout"
   with the pulsing dot only when a session exists, the resume sheet (CONTINUE, Discard with
   the web's cleanup, Keep it for later), "START WORKOUT", the model area from step 09, the
   dim overlay. 3D controls are off while the start sheet is open.
2. Exercise panel per 4.6: sheet with drag on the header (150 px), title, close, subgroup
   tabs only when more than one with the web's sort and labels, the three states, exercise
   cards with the difficulty colors, details (reuse `ExerciseDetailSheet`), "+" opens add to
   workout.
3. Add to workout, both steps per 4.6, with every default and limit, create-new inline, the
   "Added to X" confirmation for 1.4 s, and the two error texts. KNOWN_BUGS #9 as is.
4. Start workout sheet per 4.7: continue last, EMPTY WORKOUT, the routine list with
   skeletons, empty text, per-row spinner. KNOWN_BUGS #10 as is.
5. Mini preview in the panel header (last 4.5 item): target group lime, the rest faint,
   subgroup highlighting for the 8 mappings, camera fit. It is a second 3D view. Measure FPS
   and memory with the panel open. If the phone stays smooth, keep it. If it drops frames or
   memory grows a lot, stop and ask Ben with the numbers before choosing another way.
6. Replace the temporary Home from step 09.

## Verify on the phone
- Greeting at different times (change the phone clock only if Ben agrees; otherwise check the
  function against all 7 ranges in code and one live).
- Continue workout: start a workout in the app, "Save & Continue Later", Home shows the card,
  CONTINUE resumes it, and also Discard and Keep it for later.
- Start sheet: empty workout, pick a routine, continue last.
- Panel: every muscle group with subgroups and without, details, add to an existing routine
  and to a new one, with grips, RIR, duration exercise, bodyweight, weight in lbs; the
  routine in My Workouts shows the item with the right values.
- Panel drag to dismiss, overlay tap, Android back order (sheet, then panel, then Home rules).
- FPS and memory with the panel and preview open; report the numbers.

## Done when
All 4.4, 4.6 and 4.7 items and the 4.5 mini preview item are ticked.
