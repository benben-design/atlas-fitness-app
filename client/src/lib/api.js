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

export async function authFetch(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (res.status === 401) {
    const refreshed = await tryRefresh();

    if (refreshed) {
      // Retry with fresh access token cookie
      return fetch(`${API}${path}`, {
        ...options,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });
    }

    // Both access and refresh tokens are invalid — force sign-out
    window.dispatchEvent(new Event('auth:session-expired'));
  }

  return res;
}
