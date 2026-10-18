// mobile/src/lib/apiClient.js
// ─────────────────────────────────────────────────────────────
// apiFetch(path, options): the React Native counterpart of client/src/lib/api.js authFetch,
// with Bearer tokens instead of cookies.
//  - Sends the access token as `Authorization: Bearer` with `X-Auth-Mode: token`, and never
//    cookies (credentials: 'omit'), so the app's native cookie jar stays empty.
//  - On a 401, a single refresh attempt is made; concurrent 401s wait for that same refresh,
//    so only one POST /refresh is ever in flight at a time. Then the request is retried once.
//  - If the refresh fails, 'session-expired' listeners are called (the web dispatches
//    'auth:session-expired'), unless noSessionExpiry is set.
// The response is returned untouched, so callers can stream its body (coach).
// ─────────────────────────────────────────────────────────────
import { fetch } from 'expo/fetch';
import { API_URL } from './config';
import { clearTokens, getAccessToken, getRefreshToken, loadTokens, saveTokens } from './tokens';

// ── Session-expired listeners ────────────────────────────────

const expiredListeners = new Set();

export function onSessionExpired(listener) {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}

// ── Refresh (single flight) ──────────────────────────────────
// The first caller starts the refresh; callers that arrive while it is running get the
// same promise.

let refreshing = null;

function refreshAccessToken() {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const refreshToken = await getRefreshToken();
        if (!refreshToken) return false;

        if (__DEV__) console.log('[apiClient] refreshing the access token');
        const res = await fetch(`${API_URL}/api/auth/refresh`, {
          method:      'POST',
          credentials: 'omit',
          headers:     { 'Content-Type': 'application/json', 'X-Auth-Mode': 'token' },
          body:        JSON.stringify({ refresh_token: refreshToken }),
        });

        // Rejected by the server: the web's /refresh clears both cookies here, so the
        // stored tokens are deleted the same way. A network error keeps them, so the next
        // launch can still restore the session.
        if (res.status === 401) {
          await clearTokens();
          return false;
        }
        if (!res.ok) return false;

        const { access_token } = await res.json();
        if (!access_token) return false;
        await saveTokens({ access_token });
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

// ── apiFetch ─────────────────────────────────────────────────

// noSessionExpiry: true suppresses the session-expired event on unrecoverable 401s.
// Use for non-critical calls where a failed auth should not sign the user out.
export async function apiFetch(path, options = {}) {
  const { noSessionExpiry, ...fetchOptions } = options;
  await loadTokens();

  // Headers are built per attempt, so the retry carries the refreshed token.
  const send = () => {
    const token = getAccessToken();
    return fetch(`${API_URL}${path}`, {
      ...fetchOptions,
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Mode':  'token',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchOptions.headers,
      },
    });
  };

  const res = await send();

  if (res.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return send();

    if (!noSessionExpiry) expiredListeners.forEach(listener => listener());
  }

  return res;
}
