// mobile/src/api/auth.js
// ─────────────────────────────────────────────────────────────
// Auth calls in token mode (X-Auth-Mode: token): the server returns the tokens in the
// response body and sets no cookies. Mirrors the actions in client/src/hooks/useAuth.jsx:
// sign-in and sign-up return { user, error }, where error is null or { message }.
// ─────────────────────────────────────────────────────────────
import { fetch } from 'expo/fetch';
import { API_URL } from '../lib/config';
import { apiFetch } from '../lib/apiClient';
import { clearTokens, hasStoredSession, saveTokens } from '../lib/tokens';

const NETWORK_ERROR = 'Network error. Please check your connection and try again.';

async function startSession(path, body, fallbackError) {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method:      'POST',
      credentials: 'omit',
      headers:     { 'Content-Type': 'application/json', 'X-Auth-Mode': 'token' },
      body:        JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return { user: null, error: { message: data.error ?? fallbackError } };
    await saveTokens(data);
    return { user: data.user, error: null };
  } catch {
    return { user: null, error: { message: NETWORK_ERROR } };
  }
}

export function signIn(email, password) {
  return startSession('/api/auth/login', { email, password }, 'Sign-in failed.');
}

export function signUp(email, password, username) {
  return startSession('/api/auth/register', { email, password, username }, 'Sign-up failed.');
}

// Session restore on launch, as on the web: /me, and on a 401 one refresh and /me again
// (apiFetch does both). Returns the user, or null when signed out. With no stored session
// it returns at once, so a signed-out launch never waits for the network.
export async function restoreSession() {
  if (!(await hasStoredSession())) return null;
  try {
    const res = await apiFetch('/api/auth/me', { noSessionExpiry: true });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user ?? null;
  } catch {
    return null;
  }
}

// Sign out: forget the session, then tell the server. The server keeps no session state (it
// only clears cookies, which token mode never sets), so forgetting the session means deleting
// the stored tokens, and POST /logout is only a courtesy: it is sent without waiting and its
// failure is ignored. Fixed in RN only (KNOWN_BUGS #11): sign-out works with no network and
// never throws. The web awaits /logout first, so offline it throws and the user stays signed in.
export async function signOut() {
  try {
    await clearTokens();
  } catch {
    // secure storage failed: the user is still signed out in memory (useAuth clears it)
  }
  fetch(`${API_URL}/api/auth/logout`, {
    method:      'POST',
    credentials: 'omit',
    headers:     { 'X-Auth-Mode': 'token' },
  }).catch(() => {});
  return { error: null };
}
