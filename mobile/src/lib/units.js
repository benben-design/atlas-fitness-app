// mobile/src/lib/units.js
// Copied unchanged from client/src/lib/units.js. The only edit: the "no value" mark that
// formatWeight returns is written as the escape \u2014, so the file holds no dash characters
// while the displayed text stays identical.
// ─────────────────────────────────────────────────────────────
// Unit conversion helpers. All DB values are stored in metric (kg, cm).
// These helpers convert for display and convert user input back to metric.

const KG_TO_LBS = 2.20462;
const LBS_TO_KG = 1 / KG_TO_LBS;

// ── Weight ────────────────────────────────────────────────────

export function kgToLbs(kg) {
  return Math.round(parseFloat(kg) * KG_TO_LBS * 10) / 10;
}

export function lbsToKg(lbs) {
  return Math.round(parseFloat(lbs) * LBS_TO_KG * 10) / 10;
}

// Convert a stored kg value to the user's display unit.
export function displayWeight(kg, unit) {
  if (kg == null) return null;
  const n = parseFloat(kg);
  return unit === 'lbs' ? kgToLbs(n) : Math.round(n * 10) / 10;
}

// Return "80 kg" or "176.4 lbs" for a stored kg value.
export function formatWeight(kg, unit) {
  const v = displayWeight(kg, unit);
  if (v == null) return '\u2014';
  return `${v} ${unit}`;
}

// Convert a display-unit value entered by the user back to kg for storage.
export function toKg(val, unit) {
  const n = parseFloat(val);
  if (isNaN(n)) return null;
  return unit === 'lbs' ? lbsToKg(n) : n;
}

// ── Height ────────────────────────────────────────────────────

// Convert cm to { ft, in } (inches rounded).
export function cmToFtIn(cm) {
  const totalInches = parseFloat(cm) / 2.54;
  const ft  = Math.floor(totalInches / 12);
  const ins = Math.round(totalInches % 12);
  return { ft, in: ins };
}

// Convert ft + inches back to cm.
export function ftInToCm(ft, inches) {
  const total = (parseInt(ft, 10) || 0) * 12 + (parseInt(inches, 10) || 0);
  return Math.round(total * 2.54 * 10) / 10;
}
