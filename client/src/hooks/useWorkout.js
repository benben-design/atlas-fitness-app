// client/src/hooks/useWorkout.js
// ─────────────────────────────────────────────────────────────
// Manages the entire active workout session in memory.
// Persists the active session to sessionStorage so a page
// refresh mid-workout doesn't lose it.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import { useAuth } from './useAuth.jsx';
import { authFetch } from '../lib/api.js';

const SESSION_KEY = 'fitcore_active_session';

export function useWorkout() {
  const { user } = useAuth();

  const [activeSession, setActiveSession] = useState(null);
  const [loggedSets, setLoggedSets]       = useState([]);
  const [isLogging, setIsLogging]         = useState(false);

  // Keep a ref so async actions always read the latest activeSession
  // without needing it in their dependency arrays.
  const activeSessionRef = useRef(activeSession);
  useEffect(() => { activeSessionRef.current = activeSession; }, [activeSession]);

  // ─────────────────────────────────────────────────────────────
  // Session recovery on mount
  // ─────────────────────────────────────────────────────────────

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(SESSION_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.session_id) setActiveSession(parsed);
      }
    } catch {
      // Corrupt sessionStorage value — ignore and start fresh
    }
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────

  function persistSession(session) {
    if (session) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // startSession
  // ─────────────────────────────────────────────────────────────

  async function startSession() {
    setIsLogging(true);
    try {
      const res  = await authFetch('/api/workouts/sessions', {
        method: 'POST',
        body:   JSON.stringify({ user_id: user.id }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        return { error: json.error ?? 'Failed to start session' };
      }

      const session = { session_id: json.data.session_id, started_at: Date.now() };
      setActiveSession(session);
      activeSessionRef.current = session;
      persistSession(session);
      return { error: null };
    } catch (err) {
      return { error: err.message ?? 'Network error' };
    } finally {
      setIsLogging(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // logSet
  // ─────────────────────────────────────────────────────────────

  async function logSet(setData) {
    // Auto-start a session if none is active
    if (!activeSessionRef.current) {
      const { error } = await startSession();
      if (error) return { error };
    }

    setIsLogging(true);
    try {
      const res  = await authFetch('/api/workouts/sets', {
        method: 'POST',
        body:   JSON.stringify({
          session_id: activeSessionRef.current.session_id,
          user_id:    user.id,
          ...setData,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        return { error: json.error ?? 'Failed to log set' };
      }

      setLoggedSets(prev => [...prev, { ...setData, set_id: json.data.set_id }]);
      return { error: null };
    } catch (err) {
      return { error: err.message ?? 'Network error' };
    } finally {
      setIsLogging(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // finishSession
  // ─────────────────────────────────────────────────────────────

  async function finishSession() {
    const session = activeSessionRef.current;
    if (!session) return { error: null };

    setIsLogging(true);
    try {
      const res  = await authFetch(`/api/workouts/sessions/${session.session_id}/finish`, {
        method: 'PATCH',
        body:   JSON.stringify({ user_id: user.id }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        return { error: json.error ?? 'Failed to finish session' };
      }

      setActiveSession(null);
      setLoggedSets([]);
      persistSession(null);
      return { error: null };
    } catch (err) {
      return { error: err.message ?? 'Network error' };
    } finally {
      setIsLogging(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // discardSession — local-only reset, no API call
  // ─────────────────────────────────────────────────────────────

  function discardSession() {
    setActiveSession(null);
    setLoggedSets([]);
    persistSession(null);
  }

  // ─────────────────────────────────────────────────────────────
  // Public API
  // ─────────────────────────────────────────────────────────────

  return {
    activeSession,
    loggedSets,
    isLogging,
    startSession,
    finishSession,
    logSet,
    discardSession,
  };
}
