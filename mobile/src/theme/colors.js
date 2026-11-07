// mobile/src/theme/colors.js
// ─────────────────────────────────────────────────────────────
// Color tokens, copied from client/src/styles/global.css (:root). The extra entries are
// literals that the web's module CSS repeats outside the tokens.
// ─────────────────────────────────────────────────────────────
export const colors = {
  bg:           '#0a0a0f',
  surface:      '#12121a',
  surface2:     '#1c1c28',
  border:       '#2a2a3d',
  accent:       '#e8ff47',   // electric lime, the hero accent
  accentDim:    '#b8cc1a',
  text:         '#f0f0f5',
  textMuted:    '#8888aa',
  danger:       '#ff4747',
  success:      '#2ecc71',
  superset:     '#ff9f43',
  beginner:     '#2ecc71',
  intermediate: '#f39c12',
  advanced:     '#e74c3c',

  // 3D model overlay highlights
  muscleHover:  'rgba(232, 255, 71, 0.25)',
  muscleActive: 'rgba(232, 255, 71, 0.55)',

  // Repeated literals from module CSS
  onAccent:     '#0a0a0f',   // text on lime buttons
  badgeRed:     '#ff3b30',   // profile-needed dot
  splash:       '#0a0d16',   // splash artwork background
};
