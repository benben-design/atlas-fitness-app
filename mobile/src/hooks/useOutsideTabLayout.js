// mobile/src/hooks/useOutsideTabLayout.js
// ─────────────────────────────────────────────────────────────
// For screens that the web renders outside AppLayout: Profile (step 02) and the active
// workout (step 05). While the screen is mounted, the tab screen underneath unmounts its
// pages and bars; when it closes, they mount fresh on the same tab, exactly like the web's
// route change. Coach (step 12) relies on this for its fresh chat after Profile or a workout.
// See src/lib/tabLayout.js.
// ─────────────────────────────────────────────────────────────
import { useLayoutEffect } from 'react';
import { enterOutsideTabLayout } from '../lib/tabLayout';

export function useOutsideTabLayout() {
  useLayoutEffect(() => enterOutsideTabLayout(), []);
}
