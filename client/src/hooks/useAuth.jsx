// client/src/hooks/useAuth.jsx
import { createContext, useContext, useEffect, useState } from 'react';
import { initPurchases, identifyPurchases, logoutPurchases } from '../lib/revenuecat.js';

const API = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL ?? '');

// ─────────────────────────────────────────────────────────────────────────────
// Context
// ─────────────────────────────────────────────────────────────────────────────

const AuthContext = createContext(null);

// ─────────────────────────────────────────────────────────────────────────────
// Provider
// ─────────────────────────────────────────────────────────────────────────────

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from httpOnly cookie on mount.
  // If the access token is expired but the refresh token is still valid,
  // POST /refresh first so /me succeeds.
  useEffect(() => {
    async function restoreSession() {
      try {
        let res = await fetch(`${API}/api/auth/me`, { credentials: 'include' });

        if (res.status === 401) {
          // Access token expired — try refresh once
          const refreshRes = await fetch(`${API}/api/auth/refresh`, {
            method:      'POST',
            credentials: 'include',
          });
          if (!refreshRes.ok) {
            setUser(null);
            return;
          }
          res = await fetch(`${API}/api/auth/me`, { credentials: 'include' });
        }

        const data = res.ok ? await res.json() : null;
        setUser(data?.user ?? null);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    restoreSession();
  }, []);

  // Clear user state when authFetch detects a fully-expired session
  useEffect(() => {
    function handleExpired() { setUser(null); }
    window.addEventListener('auth:session-expired', handleExpired);
    return () => window.removeEventListener('auth:session-expired', handleExpired);
  }, []);

  // ── RevenueCat (native only; no-op on web) ────────────────────────────────
  // Configure the SDK once on startup...
  useEffect(() => { initPurchases(); }, []);

  // ...then identify the user to RevenueCat whenever their id becomes known
  // (sign-in, sign-up, or session restore) so purchases map to users.id and the
  // Stage 3 webhook can resolve app_user_id → the right user.
  useEffect(() => {
    if (user?.id) identifyPurchases(user.id);
  }, [user?.id]);

  // ─────────────────────────────────────────────────────────────────────────
  // Auth actions — all return { error } so callers can handle failures
  // ─────────────────────────────────────────────────────────────────────────

  const signIn = async (email, password) => {
    try {
      const res  = await fetch(`${API}/api/auth/login`, {
        method:      'POST',
        headers:     { 'Content-Type': 'application/json' },
        credentials: 'include',
        body:        JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return { error: { message: data.error ?? 'Sign-in failed.' } };
      setUser(data.user);
      return { error: null };
    } catch {
      return { error: { message: 'Network error. Please check your connection and try again.' } };
    }
  };

  const signUp = async (email, password, username) => {
    try {
      const res  = await fetch(`${API}/api/auth/register`, {
        method:      'POST',
        headers:     { 'Content-Type': 'application/json' },
        credentials: 'include',
        body:        JSON.stringify({ email, password, username }),
      });
      const data = await res.json();
      if (!res.ok) return { error: { message: data.error ?? 'Sign-up failed.' } };
      setUser(data.user);
      return { error: null };
    } catch {
      return { error: { message: 'Network error. Please check your connection and try again.' } };
    }
  };

  const signOut = async () => {
    await fetch(`${API}/api/auth/logout`, {
      method:      'POST',
      credentials: 'include',
    });
    logoutPurchases();   // reset RevenueCat to anonymous (native only)
    setUser(null);
    return { error: null };
  };

  // Re-fetch the user from the server and sync local state — used after a
  // purchase so is_pro reflects the webhook write without a full reload.
  const refreshUser = async () => {
    try {
      let res = await fetch(`${API}/api/auth/me`, { credentials: 'include' });
      if (res.status === 401) {
        const refreshRes = await fetch(`${API}/api/auth/refresh`, {
          method:      'POST',
          credentials: 'include',
        });
        if (!refreshRes.ok) return null;
        res = await fetch(`${API}/api/auth/me`, { credentials: 'include' });
      }
      if (!res.ok) return null;
      const data = await res.json();
      setUser(data?.user ?? null);
      return data?.user ?? null;
    } catch {
      return null;
    }
  };

  const markOnboardingComplete = () => {
    setUser(prev => prev ? { ...prev, onboarding_completed: true } : prev);
  };

  // Merge arbitrary fields into the cached user object without a round-trip.
  const patchUser = (updates) => {
    setUser(prev => prev ? { ...prev, ...updates } : prev);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, markOnboardingComplete, patchUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
