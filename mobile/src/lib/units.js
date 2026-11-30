// mobile/src/lib/units.js
// Copied unchanged from client/src/lib/units.js. The only edit: the "no value" mark that
// formatWeight returns is written as the escape \u2014, so the file holds no dash characters
// while the displayed text stays identical.
// Fixed in RN only (KNOWN_BUGS #28): lbs are converted to kg at 0.01 kg. The web rounds to
// 0.1 kg, so 225 lb was stored as 102.1 kg and came back as 225.1 lb. The DECIMAL(6,2)
// columns (routine items, sets, targets) now round-trip every typed lbs value exactly at the
// 0.1 lb the app displays. Profile body weight (DECIMAL(5,1)) passes decimals = 1 and keeps
// the web's rounding; its drift needs a column migration (Ben's decision).
// ─────────────────────────────────────────────────────────────
// Unit conversion helpers. All DB values are stored in metric (kg, cm).
// These helpers convert for display and convert user input back to metric.

const KG_TO_LBS = 2.20462;
const LBS_TO_KG = 1 / KG_TO_LBS;

// ── Weight ────────────────────────────────────────────────────

export function kgToLbs(kg) {
  return Math.round(parseFloat(kg) * KG_TO_LBS * 10) / 10;
}

// decimals: 2 for the DECIMAL(6,2) columns (routine items, sets, targets), 1 for
// users.body_weight_kg (DECIMAL(5,1)).
export function lbsToKg(lbs, decimals = 2) {
  const f = 10 ** decimals;
  return Math.round(parseFloat(lbs) * LBS_TO_KG * f) / f;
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
export function toKg(val, unit, decimals = 2) {
  const n = parseFloat(val);
  if (isNaN(n)) return null;
  return unit === 'lbs' ? lbsToKg(n, decimals) : n;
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
