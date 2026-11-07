// mobile/src/lib/cssGradient.js
// ─────────────────────────────────────────────────────────────
// CSS linear-gradient(<angle>, ...) as expo-linear-gradient start/end points. CSS sizes the
// gradient line so its ends pass through the box corners; this reproduces that for a box of
// the given size, so a gradient runs exactly as it does in the browser.
// ─────────────────────────────────────────────────────────────

export function gradientPoints(angleDeg, width, height) {
  const angle = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(angle);    // CSS 0deg points up, 90deg points right
  const dy = -Math.cos(angle);
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  return {
    start: { x: 0.5 - (dx * half) / width, y: 0.5 - (dy * half) / height },
    end:   { x: 0.5 + (dx * half) / width, y: 0.5 + (dy * half) / height },
  };
}

// CSS interpolates gradients in premultiplied alpha, Android does not. Fading to the same
// color at alpha 0 (instead of `transparent`, which is black) matches the browser.
export const clearOf = (r, g, b) => `rgba(${r}, ${g}, ${b}, 0)`;
