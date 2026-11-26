# Step 08 - Progress

## Goal
The Progress tab with its four sections (frequency, strength, volume, consistency), goals and
targets, matching the web charts closely enough that a user would not notice the switch.

## Read first
- `client/src/pages/ProgressPage.jsx` and its CSS module, `client/src/api/progress.js`.
- Checklist 4.17, and the 4.1 `isTabActive` item (Progress reloads silently).
- Plan section 7: `react-native-gifted-charts` (fallback `victory-native`), the own picker
  sheet replacing `<select>`, the heatmap as plain Views.
- `KNOWN_BUGS.md` #6, #7 (ported as is).
- Current RN: `src/api/progress.js` (extend it), the shared `Sheet` and `Toast`.

## Build
1. Library check first (R5): on the device, prove gifted-charts can draw (a) the weekly
   frequency bars with per-bar colors, value labels, a dashed goal line with a label, an
   outlined current bar and a tooltip, and (b) the strength line with larger PR points with
   a dark outline and a dashed target line. If something essential is impossible, try the
   fallback or draw that piece with `react-native-svg`, and record the choice.
2. The page per 4.17, section by section, with every empty state and insight text copied
   from the web: stat strip with the inline weekly goal editor (1-14, save, revert on
   failure, toast), section headers, Weekly Frequency (8 Sunday-based weeks, NOW, goal
   line), Strength Progress (exercise picker sheet, 30D / 90D / All with 90D default, PR and
   target, insight, empty states), target editor (save, remove, toasts), Weekly Volume (4W /
   8W / 12W with 8W default, axis "12k" format, insight, hint), Consistency heatmap (13
   weeks, Monday rows, labels, 4 levels with glow, future days empty, legend, insight).
3. Copy the date and week logic from the web unchanged (that is where KNOWN_BUGS #7 lives;
   keep it).
4. Staggered entry animations and skeletons as on the web; silent reload when the tab
   becomes active.

## Verify on the phone
- `testPro` with real history from earlier steps. Add sessions on different days and weeks
  through the app (or Log as done) until every chart has data; do not write to the database
  directly unless Ben agrees.
- Every range button, the exercise picker, the goal editor at 1 and 14 and a failure,
  target save / edit / remove in kg and in lbs (KNOWN_BUGS #6 reproduced).
- A throwaway user: every empty state.
- Compare each chart with the web of this copy on the same data if a browser is available
  (same bars, same heights, same labels).
- Scroll and swipe performance: no visible stutter on tab switch.

## Done when
All 4.17 items are ticked and the chart library choice is recorded with its version.
