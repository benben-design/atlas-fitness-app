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
  white:        '#ffffff',

  // Onboarding and profile fields (OnboardingPage.module.css)
  accentTint:     'rgba(232, 255, 71, 0.08)',   // selected card / gender pill background
  accentFocus:    'rgba(232, 255, 71, 0.5)',    // focused input border
  accentFaint:    'rgba(232, 255, 71, 0.25)',   // program card border
  dangerFaint:    'rgba(255, 71, 71, 0.45)',    // gender pill error border
  uaPlaceholder:  '#757575',                    // Chrome's default ::placeholder color (no rule set)
  gateBackdrop:   'rgba(6, 6, 10, 0.74)',       // age gate overlay
  supersetTint:   'rgba(255, 159, 67, 0.12)',   // age gate badge background
  supersetBorder: 'rgba(255, 159, 67, 0.4)',    // age gate badge border
};
