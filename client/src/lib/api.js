// client/src/lib/api.js
// ─────────────────────────────────────────────────────────────
// Authenticated fetch wrapper. Cookies are sent automatically
// via credentials:'include'. On a 401, a single refresh attempt
// is made; concurrent 401s queue behind the first refresh so
// only one POST /refresh is ever in flight at a time.
// ─────────────────────────────────────────────────────────────

// In dev, use relative paths so requests go through the Vite proxy (same-origin).
// This avoids cross-site cookie restrictions when the API is on a different host/port.
// In production, use the absolute API URL.
const API = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL ?? '');

// ── Refresh-token queue ──────────────────────────────────────
// Prevents multiple simultaneous 401s from each firing their own
// refresh request. The first caller refreshes; others wait.

let isRefreshing = false;
let refreshQueue = [];

async function tryRefresh() {
  if (isRefreshing) {
    return new Promise(resolve => refreshQueue.push(resolve));
  }

  isRefreshing = true;
  try {
    const res = await fetch(`${API}/api/auth/refresh`, {
      method:      'POST',
      credentials: 'include',
    });
    const ok = res.ok;
    refreshQueue.forEach(resolve => resolve(ok));
    return ok;
  } catch {
    refreshQueue.forEach(resolve => resolve(false));
    return false;
  } finally {
    refreshQueue = [];
    isRefreshing  = false;
  }
}

// ── authFetch ────────────────────────────────────────────────

// noSessionExpiry: true suppresses the session-expired event on unrecoverable 401s.
// Use for non-critical calls where a failed auth should not log the user out.
export async function authFetch(path, options = {}) {
  const { noSessionExpiry, ...fetchOptions } = options;

  const res = await fetch(`${API}${path}`, {
    ...fetchOptions,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...fetchOptions.headers,
    },
  });

  if (res.status === 401) {
    const refreshed = await tryRefresh();

    if (refreshed) {
      return fetch(`${API}${path}`, {
        ...fetchOptions,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...fetchOptions.headers,
        },
      });
    }

    if (!noSessionExpiry) {
      window.dispatchEvent(new Event('auth:session-expired'));
    }
  }

  return res;
}
