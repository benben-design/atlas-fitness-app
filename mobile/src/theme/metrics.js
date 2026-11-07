// mobile/src/theme/metrics.js
// ─────────────────────────────────────────────────────────────
// Spacing, radii, shadows, motion and fixed layout sizes from client/src/styles/global.css.
// Shadows are React Native `boxShadow` strings (New Architecture).
// ─────────────────────────────────────────────────────────────
import { Easing } from 'react-native-reanimated';

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, xxl: 64 };

export const radii = { sm: 6, md: 12, lg: 20 };

export const shadows = {
  card:       '0 4px 32px rgba(0, 0, 0, 0.5)',
  glow:       '0 0 24px rgba(232, 255, 71, 0.2)',
  glowStrong: '0 0 80px rgba(232, 255, 71, 0.28)',
};

// CSS `ease` is cubic-bezier(0.25, 0.1, 0.25, 1).
export const easings = {
  ease:    Easing.bezier(0.25, 0.1, 0.25, 1),
  slow:    Easing.bezier(0.16, 1, 0.3, 1),        // --transition-slow
  swipe:   Easing.bezier(0.25, 0.46, 0.45, 0.94), // tab pager snap (App.jsx)
  slide:   Easing.bezier(0.4, 0.0, 0.2, 1),       // detail pane, tab indicator
};

export const durations = { fast: 150, normal: 280, slow: 520 };

export const layout = {
  tabBarHeight: 62,   // --tab-bar-height
  navbarHeight: 72,   // --navbar-height, plus the top inset on native
};
