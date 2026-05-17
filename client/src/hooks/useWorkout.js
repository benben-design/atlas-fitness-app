// client/src/hooks/useWorkout.js
// ─────────────────────────────────────────────────────────────
// Manages the entire active workout session in memory.
// Persists session + logged sets to sessionStorage so a page
// refresh mid-workout doesn't lose anything.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import { authFetch } from '../lib/api.js';

const SESSION_KEY = 'atlas_active_session';

export function useWorkout() {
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
      const stored = localStorage.getItem(SESSION_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.session_id) {
          setActiveSession({ session_id: parsed.session_id, started_at: parsed.started_at });
          setLoggedSets(parsed.sets ?? []);
        }
      }
    } catch {
      // Corrupt localStorage value — ignore and start fresh
    }
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────

  function persistSession(session, sets) {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, sets: sets ?? [] }));
    } else {
      localStorage.removeItem(SESSION_KEY);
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
        body:   JSON.stringify({}),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        return { error: json.error ?? 'Failed to start session' };
      }

      const session = { session_id: json.data.session_id, started_at: Date.now() };
      setActiveSession(session);
      activeSessionRef.current = session;
      persistSession(session, []);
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
          ...setData,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        return { error: json.error ?? 'Failed to log set' };
      }

      const newSet = { ...setData, set_id: json.data.set_id };
      setLoggedSets(prev => {
        const updated = [...prev, newSet];
        persistSession(activeSessionRef.current, updated);
        return updated;
      });
      return { error: null };
    } catch (err) {
      return { error: err.message ?? 'Network error' };
    } finally {
      setIsLogging(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // deleteSet
  // ─────────────────────────────────────────────────────────────

  async function deleteSet(setId) {
    try {
      const res  = await authFetch(`/api/workouts/sets/${setId}`, { method: 'DELETE' });
      const json = await res.json();

      if (!res.ok || !json.success) {
        return { error: json.error ?? 'Failed to delete set' };
      }

      setLoggedSets(prev => {
        const updated = prev.filter(s => s.set_id !== setId);
        persistSession(activeSessionRef.current, updated);
        return updated;
      });
      return { error: null };
    } catch (err) {
      return { error: err.message ?? 'Network error' };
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
        body:   JSON.stringify({}),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        return { error: json.error ?? 'Failed to finish session' };
      }

      setActiveSession(null);
      setLoggedSets([]);
      persistSession(null);
      localStorage.setItem('atlas_last_workout_at', String(Date.now()));
      return { error: null };
    } catch (err) {
      return { error: err.message ?? 'Network error' };
    } finally {
      setIsLogging(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // discardSession — deletes session from DB + clears local state
  // ─────────────────────────────────────────────────────────────

  async function discardSession() {
    const session = activeSessionRef.current;
    if (session) {
      try {
        await authFetch(`/api/workouts/sessions/${session.session_id}`, { method: 'DELETE' });
      } catch {
        // Best-effort — clear local state regardless
      }
    }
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
    deleteSet,
    discardSession,
  };
}
