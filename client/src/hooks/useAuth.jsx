// client/src/hooks/useAuth.jsx
import { createContext, useContext, useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL;

// ─────────────────────────────────────────────────────────────────────────────
// Context
// ─────────────────────────────────────────────────────────────────────────────

const AuthContext = createContext(null);

// ─────────────────────────────────────────────────────────────────────────────
// Provider
// ─────────────────────────────────────────────────────────────────────────────

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore session from stored token on mount
    const token = localStorage.getItem('token');
    if (token) {
      fetch(`${API}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(r => (r.ok ? r.json() : null))
        .then(data => setUser(data?.user ?? null))
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // Auth actions — all return { error } so callers can handle failures
  // ─────────────────────────────────────────────────────────────────────────

  const signIn = async (email, password) => {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) return { error: { message: data.error ?? 'Sign-in failed.' } };
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return { error: null };
  };

  const signUp = async (email, password, username) => {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, username }),
    });
    const data = await res.json();
    if (!res.ok) return { error: { message: data.error ?? 'Sign-up failed.' } };
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return { error: null };
  };

  const signOut = async () => {
    localStorage.removeItem('token');
    setUser(null);
    return { error: null };
  };

  const markOnboardingComplete = () => {
    setUser(prev => prev ? { ...prev, onboarding_completed: true } : prev);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, markOnboardingComplete }}>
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
