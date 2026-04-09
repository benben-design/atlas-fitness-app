// client/src/lib/api.js
// ─────────────────────────────────────────────────────────────
// Thin fetch wrapper that attaches the stored JWT token to
// every request. Use this for all authenticated API calls.
// ─────────────────────────────────────────────────────────────

const API = import.meta.env.VITE_API_URL;

export async function authFetch(path, options = {}) {
  const token = localStorage.getItem('token');

  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  return res;
}
