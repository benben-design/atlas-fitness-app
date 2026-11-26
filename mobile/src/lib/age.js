// mobile/src/lib/age.js
// ─────────────────────────────────────────────────────────────
// Date of birth helpers, copied from client/src/pages/OnboardingPage.jsx (the age gate) and
// its date input (`max={new Date().toISOString().slice(0, 10)}`).
// ─────────────────────────────────────────────────────────────

// Minimum age below which we advise against structured gym training.
export const MIN_RECOMMENDED_AGE = 14;

// Computes whole-year age from a 'YYYY-MM-DD' date string. Returns NaN if invalid.
export function ageFromDob(dobStr) {
  const birth = new Date(dobStr);
  if (isNaN(birth.getTime())) return NaN;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

// The web's `max` attribute: today's date in UTC, as 'YYYY-MM-DD'.
export function maxDobString() {
  return new Date().toISOString().slice(0, 10);
}

// 'YYYY-MM-DD' for the calendar day of a local Date (what a date input's value holds).
export function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// A local Date at noon on the calendar day of a 'YYYY-MM-DD' string (noon keeps the day
// stable across time zones and daylight saving changes).
export function fromDateString(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
