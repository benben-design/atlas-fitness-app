// mobile/src/theme/typography.js
// ─────────────────────────────────────────────────────────────
// Font families, embedded at build time by the expo-font config plugin (app.json). Each family
// holds only the weights the web loads from Google Fonts (client/index.html), so a requested
// fontWeight resolves to the same face the browser picks: DM Sans 700 renders as 600, and
// Bebas Neue at 700 is synthesized bold, on Android as in Chrome.
// ─────────────────────────────────────────────────────────────
export const fonts = {
  display: 'BebasNeue',        // --font-display
  brand:   'BarlowCondensed',  // --font-brand (700, 900)
  body:    'DMSans',           // --font-body (300, 400, 500, 600)
};

// The web inherits `line-height: 1.6` from body; React Native has no inheritance.
export const BODY_LINE_HEIGHT = 1.6;

// CSS letter-spacing is in em, React Native needs px.
export const em = (value, fontSize) => value * fontSize;

// Line height in px for a CSS unitless ratio.
export const lh = (fontSize, ratio = BODY_LINE_HEIGHT) => Math.round(fontSize * ratio * 100) / 100;

// Android adds font padding above and below text by default; the web has none.
export const textReset = { includeFontPadding: false };
