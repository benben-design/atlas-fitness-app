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
  black:        '#000000',

  // Onboarding and profile fields (OnboardingPage.module.css)
  accentTint:     'rgba(232, 255, 71, 0.08)',   // selected card / gender pill background
  accentFocus:    'rgba(232, 255, 71, 0.5)',    // focused input border
  accentFaint:    'rgba(232, 255, 71, 0.25)',   // program card border
  dangerFaint:    'rgba(255, 71, 71, 0.45)',    // gender pill error border
  uaPlaceholder:  '#757575',                    // Chrome's default ::placeholder color (no rule set)
  gateBackdrop:   'rgba(6, 6, 10, 0.74)',       // age gate overlay
  supersetTint:   'rgba(255, 159, 67, 0.12)',   // age gate badge background
  supersetBorder: 'rgba(255, 159, 67, 0.4)',    // age gate badge border

  // Profile page (ProfilePage.module.css)
  accentTintProfile: 'rgba(232, 255, 71, 0.1)',   // selected gender pill
  accentTintUnit:    'rgba(232, 255, 71, 0.12)',  // selected unit button
  accentBorderPro:   'rgba(232, 255, 71, 0.3)',   // PRO badge border
  textMutedHalf:     'rgba(136, 136, 170, 0.5)',  // number placeholder (muted at opacity 0.5)
  spinnerTrack:      'rgba(10, 10, 15, 0.3)',     // dark spinner ring
  whiteLine:         'rgba(255, 255, 255, 0.14)', // Sign Out border
  whitePress:        'rgba(255, 255, 255, 0.09)', // Sign Out pressed
  whiteHairline:     'rgba(255, 255, 255, 0.08)', // delete dialog border
  whiteInputLine:    'rgba(255, 255, 255, 0.1)',  // delete password border
  dangerSoft:        '#ff4d4d',                   // profile error text, delete title and button
  dangerLight:       '#ff6b6b',                   // delete error text
  dangerLine:        'rgba(255, 77, 77, 0.25)',   // Delete Account border
  dangerText:        'rgba(255, 77, 77, 0.85)',   // Delete Account text
  dangerFocus:       'rgba(255, 77, 77, 0.6)',    // delete password focus border
  overlayDim:        'rgba(0, 0, 0, 0.6)',        // delete dialog backdrop

  // My Workouts (MyWorkoutsPage.module.css)
  modalBackdrop:     'rgba(0, 0, 0, 0.65)',       // create modal backdrop
  dangerBorder:      'rgba(255, 71, 71, 0.35)',   // confirm sheet Delete border
  accentDashed:      'rgba(232, 255, 71, 0.35)',  // "New Workout" dashed border
  accentLine:        'rgba(232, 255, 71, 0.3)',   // "AI Generate" border
  bannerBg:          'rgba(232, 255, 71, 0.06)',  // "Before your first workout" banner
  bannerBorder:      'rgba(232, 255, 71, 0.28)',

  // Routine detail, exercise picker, config and detail sheets (step 04)
  textMutedPlaceholder: 'rgba(136, 136, 170, 0.6)',  // "bodyweight" placeholder (muted at opacity 0.6)
  accentHover:       'rgba(232, 255, 71, 0.06)',  // picker "+" pressed is 0.18; this is the faint lime fill
  accentPress:       'rgba(232, 255, 71, 0.12)',  // round icon buttons :active
  accentPressStrong: 'rgba(232, 255, 71, 0.18)',  // picker add / info :active
  accentDone:        'rgba(232, 255, 71, 0.08)',  // picker "Done" with changes
  dangerPress:       'rgba(255, 71, 71, 0.12)',   // remove (X) :active
  dangerTint:        'rgba(255, 71, 71, 0.08)',   // picker "-" background
  dangerHalf:        'rgba(255, 71, 71, 0.5)',    // picker "-" border
  dangerPressStrong: 'rgba(255, 71, 71, 0.28)',   // picker "-" :active
  dangerToggleBg:    'rgba(255, 71, 71, 0.06)',   // "Cancel Superset" background
  rowLine:           'rgba(42, 42, 61, 0.6)',     // picker row separator
  sheetShadow:       '0 -16px 64px rgba(0, 0, 0, 0.55)',
  dragShadow:        '0 8px 32px rgba(0, 0, 0, 0.45)',
  ssFloatShadow:     '0 4px 24px rgba(255, 159, 67, 0.45)',
  supersetLine:      'rgba(255, 159, 67, 0.3)',   // superset block border
  supersetLineDrag:  'rgba(255, 159, 67, 0.7)',   // superset block border while dragged
  supersetHeaderBg:  'rgba(255, 159, 67, 0.06)',
  supersetHeaderLine:'rgba(255, 159, 67, 0.15)',
  supersetLabelDim:  'rgba(255, 159, 67, 0.65)',  // SETS / REST labels
  supersetSoftLine:  'rgba(255, 159, 67, 0.2)',   // stepper border, member separator line
  supersetPress:     'rgba(255, 159, 67, 0.16)',  // stepper button :active
  supersetMemberLine:'rgba(255, 159, 67, 0.1)',   // line between members
  supersetBadgeLine: 'rgba(255, 159, 67, 0.25)',  // member number badge border
  supersetChecked:   'rgba(255, 159, 67, 0.08)',  // picker row checked in superset mode
  beginnerTint:      'rgba(46, 204, 113, 0.15)',  // difficulty badges (ExerciseDetailSheet)
  intermediateTint:  'rgba(232, 255, 71, 0.15)',
  advancedTint:      'rgba(231, 76, 60, 0.15)',
};
