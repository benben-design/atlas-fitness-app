# Step 09 - 3D muscle model, full interaction

## Goal
The 3D model on Home behaves like the web: fitted camera, auto-rotate, drag to rotate, pinch
to zoom, tap to select a muscle group with the camera flying to it, press label, and the tab
swipe never fires from a touch that started on the model. This step builds the model
component only; the rest of Home is step 10.

## Read first
- `client/src/components/MuscleModel.jsx` (all of it: camera fitting, controls, colors,
  selection, labels, lights, the 4 px tap rule) and its CSS module.
- Checklist 4.5 (all items except the last one, the mini preview, which is step 10), and in
  4.1 "Swipe is ignored on the 3D canvas" and "All five tabs stay mounted".
- `MIGRATION_PLAN.md` section 9a (spike results) and risk R1, `MIGRATION_PROGRESS.md` Phase 1
  step 2 (what the spike proved, the `three` Metro fix, keep-awake).
- The spike screen from commit `050233b` (`app/spike-3d.js`, removed later; read it with
  `git show`), `src/data/muscleMeshes.js`, `assets/models/ecorche-plain.glb`.
- `MIGRATION_PROGRESS.md` > Next: the design note on the canvas gesture and the tab swipe.

## Build
1. `MuscleModel` component from the spike plus the web logic: decoded GLB, materials (bones
   ivory and not tappable, mapped muscles red, unmapped meshes at 40% opacity), the mesh
   to group mapping, initial fit (+4%) and fade-in, lights and shadows as on the web.
2. Controls with Gesture Handler (drei native has no OrbitControls): one-finger drag rotates
   with the vertical angle limited to 30-150 degrees, pinch zooms between distance 1 and 10,
   auto-rotate at the web's speed while idle and stopped while pressed or selected, a move
   of 4 px or more is not a tap. Match the web's damping feel.
3. Selection: the tapped mesh turns gold, the camera animates to fit the whole group (+15%),
   and the component reports the group to its parent (Home opens the panel in step 10).
   Closing the panel animates back to the saved full-body view.
4. Press label: during a press, the pressed mesh in lime with a floating group name in
   capitals.
5. Gesture relation with the tab pager: a touch that starts on the model never moves the
   pages, a touch elsewhere on Home still swipes. Do it per touch through a gesture relation,
   not by turning the swipe off for the whole tab (design note).
6. Performance: render only while Home is the visible tab and no other screen covers it,
   without unmounting (the scene keeps its camera and state). This is invisible to the user,
   so it is an allowed deviation; record it.
7. A temporary Home page that shows only the model area (lime spinner while loading and the
   hints from 4.4, with "Pinch" wording as the web uses on mobile), so the model can be
   checked inside the real pager. Step 10 replaces this page.

## Verify on the phone
- First frame time and FPS while auto-rotating, while dragging, and while idle; memory (PSS)
  after opening Home and after 10 tab switches. Compare with the spike numbers. Report them.
- Tap each of the 12 groups at least once; a drag that ends on a muscle does not select it;
  angle limits; zoom limits; label during press.
- Swipe: starting on the model rotates it and never changes tab; starting on the hint text or
  empty area changes tab.
- Switch to History and back: same camera, no reload. Open Profile and come back (remount
  from step 02): the model reloads like the web, without a crash or a leak (check memory).

## Done when
4.5 items (except the mini preview) and the two 4.1 items are ticked, with the performance
numbers in the Done entry.
