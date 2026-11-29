// mobile/src/hooks/useAuth.js
// ─────────────────────────────────────────────────────────────
// AuthContext + AuthProvider, the React Native port of client/src/hooks/useAuth.jsx. Same
// state and actions; the session lives in secure storage (src/api/auth.js) instead of
// cookies. Every action returns { error }, where error is null or { message }.
// ─────────────────────────────────────────────────────────────
import { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, onSessionExpired } from '../lib/apiClient';
import { restoreSession, signIn as apiSignIn, signOut as apiSignOut, signUp as apiSignUp } from '../api/auth';
import { identifyPurchases, initPurchases, logoutPurchases } from '../lib/revenuecat';

const AuthContext = createContext(null);

// ─────────────────────────────────────────────────────────────
// Provider
// ─────────────────────────────────────────────────────────────

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore the session on launch: /me, and on a 401 one refresh and /me again. Any failure,
  // including no network, leaves the user signed out, as on the web.
  useEffect(() => {
    restoreSession()
      .then(restored => setUser(restored))
      .finally(() => setLoading(false));
  }, []);

  // Clear the user when apiFetch reports a fully expired session.
  useEffect(() => onSessionExpired(() => setUser(null)), []);

  // ── RevenueCat ─────────────────────────────────────────────
  // Configure once on startup, then identify the user whenever their id becomes known.
  useEffect(() => { initPurchases(); }, []);

  useEffect(() => {
    if (user?.id) identifyPurchases(user.id);
  }, [user?.id]);

  // ─────────────────────────────────────────────────────────────
  // Auth actions
  // ─────────────────────────────────────────────────────────────

  const signIn = async (email, password) => {
    const { user: signedIn, error } = await apiSignIn(email, password);
    if (error) return { error };
    setUser(signedIn);
    return { error: null };
  };

  const signUp = async (email, password, username) => {
    const { user: created, error } = await apiSignUp(email, password, username);
    if (error) return { error };
    setUser(created);
    return { error: null };
  };

  // Never throws and always clears the user, network or not (KNOWN_BUGS #11, fixed in RN only).
  const signOut = async () => {
    try {
      await apiSignOut();
      await logoutPurchases();
    } catch {
      // nothing to report: the local session is gone either way
    }
    setUser(null);
    return { error: null };
  };

  // Re-fetch the user and sync local state (after a purchase). Never signs the user out.
  const refreshUser = async () => {
    try {
      const res = await apiFetch('/api/auth/me', { noSessionExpiry: true });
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

  // Merge fields into the cached user without a round-trip.
  const patchUser = (updates) => {
    setUser(prev => prev ? { ...prev, ...updates } : prev);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, markOnboardingComplete, patchUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
