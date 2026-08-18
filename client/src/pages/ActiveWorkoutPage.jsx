// client/src/pages/ActiveWorkoutPage.jsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useWorkout }              from '../hooks/useWorkout.js';
import { useAuth }                 from '../hooks/useAuth.jsx';
import { authFetch }               from '../lib/api.js';
import { displayWeight, toKg, formatWeight } from '../lib/units.js';
import QuickLogPicker              from '../components/QuickLogPicker.jsx';
import WorkoutSummaryOverlay       from '../components/WorkoutSummaryOverlay.jsx';
import styles from './ActiveWorkoutPage.module.css';

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// Buckets routine items into display groups: regular singles + superset clusters
function groupItems(items, supersetGroups) {
  const groupMap = new Map((supersetGroups || []).map(g => [g.id, g]));
  const result   = [];
  const seen     = new Map();
  let   letterIdx = 0;
  for (const item of items) {
    if (!item.superset_group_id) {
      result.push({ type: 'regular', item });
    } else {
      const gid = item.superset_group_id;
      if (!seen.has(gid)) {
        const entry = {
          type:    'superset',
          groupId: gid,
          label:   String.fromCharCode(65 + letterIdx++),
          group:   groupMap.get(gid) || { rest_secs: 60 },
          items:   [],
        };
        seen.set(gid, entry);
        result.push(entry);
      }
      seen.get(gid).items.push(item);
    }
  }
  return result;
}

// ─────────────────────────────────────────────────────────────
// ExerciseBlock
// ─────────────────────────────────────────────────────────────

function ExerciseBlock({ item, loggedSets, isLogging, onLog, onDeleteSet, restRemaining, onSkipRest, onNextExercise, suggestion, weightUnit }) {
  const setsForThis = loggedSets.filter(s => s.exercise_id === item.exercise_id);
  const isOpen      = item._open;
  const hasNext     = item._hasNext;

  const [reps,      setReps]      = useState(String(item.reps ?? 10));
  const [weight,    setWeight]    = useState(
    item.weight_kg ? String(displayWeight(item.weight_kg, weightUnit)) : '0'
  );
  const [err,       setErr]       = useState(null);
  const [dismissed, setDismissed] = useState(false);

  const showPill = suggestion && !dismissed && (weight === '' || weight === '0');

  // Sync reps + weight from last logged set when form opens
  useEffect(() => {
    if (!isOpen) return;
    const last = setsForThis[setsForThis.length - 1];
    if (last?.weight_kg != null) setWeight(String(displayWeight(last.weight_kg, weightUnit)));
    if (last?.reps      != null) setReps(String(last.reps));
  }, [isOpen]);

  async function handleLog() {
    setErr(null);
    const result = await onLog(item, {
      reps:       parseInt(reps, 10) || 1,
      weight_kg:  parseFloat(weight) > 0 ? toKg(weight, weightUnit) : null,
      set_number: setsForThis.length + 1,
    });
    if (result?.error) setErr(result.error);
  }

  return (
    <div className={`${styles.exerciseBlock} ${isOpen ? styles.exerciseBlockOpen : ''}`}>

      {/* ── Header ────────────────────────────────────────────── */}
      <div className={styles.blockHeader} onClick={item._onToggle}>
        <div className={styles.blockInfo}>
          <span className={styles.blockMuscle}>{item.muscle_group?.toUpperCase()}</span>
          <span className={styles.blockName}>{item.exercise_name}</span>
          <span className={styles.blockPlan}>
            {item.sets}×{item.reps}{item.rep_type === 'duration' ? 's' : ''}{item.weight_kg ? ` · ${displayWeight(item.weight_kg, weightUnit)}${weightUnit}` : ''}
          </span>
        </div>
        <div className={styles.blockRight}>
          {!isOpen && restRemaining > 0 && (
            <span className={styles.restBadge}>{formatTime(restRemaining)}</span>
          )}
          {setsForThis.length > 0 && (
            <span className={styles.doneTag}>{setsForThis.length}/{item.sets}</span>
          )}
          <span className={styles.chevron}>{isOpen ? '▲' : '▼'}</span>
        </div>
      </div>

      {/* ── Logged sets ───────────────────────────────────────── */}
      {setsForThis.length > 0 && (
        <div className={styles.loggedSets}>
          {setsForThis.map((set, i) => (
            <div key={set.set_id ?? i} className={styles.setRow}>
              <span className={styles.setNum}>SET {i + 1}</span>
              <span className={styles.setVal}>{set.reps}{item.rep_type === 'duration' ? 's' : ' reps'}</span>
              <span className={styles.setVal}>{set.weight_kg ? formatWeight(set.weight_kg, weightUnit) : 'bw'}</span>
              <button className={styles.deleteSetBtn} onClick={() => onDeleteSet(set.set_id)} aria-label="Delete set">✕</button>
            </div>
          ))}
        </div>
      )}

      {/* ── Rest timer banner (appears after any set is logged) ── */}
      {isOpen && restRemaining > 0 && (
        <div className={styles.restBanner}>
          <span className={styles.restLabel}>REST</span>
          <span className={styles.restCount}>{formatTime(restRemaining)}</span>
          <button className={styles.skipBtn} onClick={onSkipRest}>SKIP</button>
        </div>
      )}

      {/* ── Inline log form ───────────────────────────────────── */}
      {isOpen && (
        <div className={styles.logForm}>
          {showPill && (
            <button
              className={styles.suggestionPill}
              onClick={() => setWeight(String(displayWeight(suggestion.suggested_weight_kg, weightUnit)))}
            >
              ↑ {displayWeight(suggestion.suggested_weight_kg, weightUnit)} {weightUnit} suggested
              <span
                className={styles.suggestionDismiss}
                role="button"
                aria-label="Dismiss suggestion"
                onClick={e => { e.stopPropagation(); setDismissed(true); }}
              >
                ×
              </span>
            </button>
          )}
          <div className={styles.logInputs}>
            <div className={styles.logInputGroup}>
              <label className={styles.logLabel}>{item.rep_type === 'duration' ? 'SECS' : 'REPS'}</label>
              <input
                className={styles.logInput}
                type="number"
                inputMode="numeric"
                min={item.rep_type === 'duration' ? '15' : '1'}
                max={item.rep_type === 'duration' ? '300' : '100'}
                step={item.rep_type === 'duration' ? '15' : '1'}
                value={reps}
                onChange={e => setReps(e.target.value)}
                onFocus={e => e.target.select()}
              />
            </div>
            <div className={styles.logInputSep} />
            <div className={styles.logInputGroup}>
              <label className={styles.logLabel}>{weightUnit.toUpperCase()}</label>
              <input
                className={styles.logInput}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.5"
                value={weight}
                onChange={e => setWeight(e.target.value)}
                onFocus={e => e.target.select()}
              />
            </div>
          </div>

          {item.sets > 0 && (
            <div className={styles.setProgress}>
              {Array.from({ length: item.sets }).map((_, i) => (
                <span key={i} className={`${styles.setDot} ${i < setsForThis.length ? styles.setDotDone : ''}`} />
              ))}
            </div>
          )}

          {err && <p className={styles.errMsg}>{err}</p>}

          <button className={styles.logBtn} onClick={handleLog} disabled={isLogging}>
            {isLogging ? '…' : `LOG SET ${setsForThis.length + 1}`}
          </button>

          {hasNext && (
            <button className={styles.nextBtn} onClick={onNextExercise}>
              NEXT EXERCISE
              <span className={styles.nextArrow}>→</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SupersetExerciseRow — one exercise inside a superset block
// ─────────────────────────────────────────────────────────────

function SupersetExerciseRow({ item, setCount, isActive, isRoundDone, isLogging, onLog, onDeleteSet, loggedSets, weightUnit }) {
  const setsForThis = loggedSets.filter(s => s.exercise_id === item.exercise_id);
  const [reps,   setReps]   = useState(String(item.reps ?? 10));
  const [weight, setWeight] = useState(item.weight_kg ? String(displayWeight(item.weight_kg, weightUnit)) : '0');
  const [err,    setErr]    = useState(null);

  useEffect(() => {
    if (!isActive) return;
    const last = setsForThis[setsForThis.length - 1];
    if (last?.weight_kg != null) setWeight(String(displayWeight(last.weight_kg, weightUnit)));
    if (last?.reps      != null) setReps(String(last.reps));
  }, [isActive]);

  async function handleLog() {
    setErr(null);
    const result = await onLog(item, {
      reps:       parseInt(reps, 10) || 1,
      weight_kg:  parseFloat(weight) > 0 ? toKg(weight, weightUnit) : null,
      set_number: setCount + 1,
    });
    if (result?.error) setErr(result.error);
  }

  return (
    <div className={`${styles.ssExercise} ${isActive ? styles.ssExerciseActive : ''}`}>
      <div className={styles.ssExerciseHeader}>
        <div className={styles.ssExerciseInfo}>
          <span className={styles.ssMuscle}>{item.muscle_group?.toUpperCase()}</span>
          <span className={styles.ssName}>{item.exercise_name}</span>
          <span className={styles.ssPlan}>
            {item.reps}{item.rep_type === 'duration' ? 's' : ' reps'}{item.weight_kg ? ` · ${displayWeight(item.weight_kg, weightUnit)}${weightUnit}` : ''}
          </span>
        </div>
        {isRoundDone && <span className={styles.ssCheck}>✓</span>}
      </div>

      {setsForThis.length > 0 && (
        <div className={styles.ssLoggedSets}>
          {setsForThis.map((set, i) => (
            <div key={set.set_id ?? i} className={styles.setRow}>
              <span className={styles.setNum}>SET {i + 1}</span>
              <span className={styles.setVal}>{set.reps}{item.rep_type === 'duration' ? 's' : ' reps'}</span>
              <span className={styles.setVal}>{set.weight_kg ? formatWeight(set.weight_kg, weightUnit) : 'bw'}</span>
              <button className={styles.deleteSetBtn} onClick={() => onDeleteSet(set.set_id)} aria-label="Delete set">✕</button>
            </div>
          ))}
        </div>
      )}

      {isActive && (
        <div className={styles.ssLogForm}>
          <div className={styles.logInputs}>
            <div className={styles.logInputGroup}>
              <label className={styles.logLabel}>{item.rep_type === 'duration' ? 'SECS' : 'REPS'}</label>
              <input
                className={styles.logInput}
                type="number"
                inputMode="numeric"
                min={item.rep_type === 'duration' ? '15' : '1'}
                max={item.rep_type === 'duration' ? '300' : '100'}
                step={item.rep_type === 'duration' ? '15' : '1'}
                value={reps}
                onChange={e => setReps(e.target.value)}
                onFocus={e => e.target.select()}
              />
            </div>
            <div className={styles.logInputSep} />
            <div className={styles.logInputGroup}>
              <label className={styles.logLabel}>{weightUnit.toUpperCase()}</label>
              <input
                className={styles.logInput}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.5"
                value={weight}
                onChange={e => setWeight(e.target.value)}
                onFocus={e => e.target.select()}
              />
            </div>
          </div>
          {err && <p className={styles.errMsg}>{err}</p>}
          <button className={styles.logBtn} onClick={handleLog} disabled={isLogging}>
            {isLogging ? '…' : `LOG SET ${setCount + 1}`}
          </button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SupersetBlock — grouped superset container
// ─────────────────────────────────────────────────────────────

function SupersetBlock({ groupId, label, group, items, loggedSets, isLogging, onLog, onRoundComplete, onDeleteSet, restRemaining, onSkipRest, weightUnit }) {
  const rounds        = items[0]?.sets ?? 3;
  const setCountPerEx = items.map(item =>
    loggedSets.filter(s => s.exercise_id === item.exercise_id).length
  );
  const completedRounds = Math.min(...setCountPerEx);
  const isFinished      = completedRounds >= rounds;
  const activeIdx       = isFinished ? -1 : setCountPerEx.findIndex(c => c === completedRounds);

  return (
    <div className={styles.supersetBlock}>
      <div className={styles.supersetHeader}>
        <div className={styles.supersetMeta}>
          <span className={styles.supersetBadge}>SUPERSET {label}</span>
          <span className={styles.supersetRoundCount}>{completedRounds}/{rounds} ROUNDS</span>
        </div>
        <div className={styles.roundDots}>
          {Array.from({ length: rounds }).map((_, i) => (
            <span key={i} className={`${styles.roundDot} ${i < completedRounds ? styles.roundDotDone : ''}`} />
          ))}
        </div>
      </div>

      {restRemaining > 0 && (
        <div className={styles.restBanner}>
          <span className={styles.restLabel}>REST</span>
          <span className={styles.restCount}>{formatTime(restRemaining)}</span>
          <button className={styles.skipBtn} onClick={onSkipRest}>SKIP</button>
        </div>
      )}

      <div className={styles.supersetExercises}>
        {items.map((item, idx) => {
          const setCount    = setCountPerEx[idx];
          const isActive    = idx === activeIdx && restRemaining === 0 && !isFinished;
          const isRoundDone = setCount > completedRounds;
          const isLast      = idx === items.length - 1;

          async function handleExLog(logItem, data) {
            const result = await onLog(logItem, data);
            if (!result?.error && isLast) onRoundComplete(group.rest_secs || 60);
            return result;
          }

          return (
            <SupersetExerciseRow
              key={item.id}
              item={item}
              setCount={setCount}
              isActive={isActive}
              isRoundDone={isRoundDone}
              isLogging={isLogging}
              onLog={handleExLog}
              onDeleteSet={onDeleteSet}
              loggedSets={loggedSets}
              weightUnit={weightUnit}
            />
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// ActiveWorkoutPage
// ─────────────────────────────────────────────────────────────

const ROUTINE_KEY = 'atlas_active_routine';

export default function ActiveWorkoutPage() {
  const navigate   = useNavigate();
  const location   = useLocation();
  const { user }   = useAuth();
  const weightUnit = user?.weight_unit ?? 'kg';

  // Captured once on mount — useState initializer prevents re-reads after
  // localStorage is cleared by handleFinish, which would cause routine → null
  // mid-render and show the "No workout selected" fallback instead of the overlay.
  const [routine] = useState(() =>
    location.state?.routine ?? (() => {
      try {
        const stored = localStorage.getItem(ROUTINE_KEY);
        return stored ? JSON.parse(stored) : null;
      } catch { return null; }
    })()
  );

  const { activeSession, loggedSets, isLogging, logSet, finishSession, discardSession, deleteSet } = useWorkout();

  const [openId,        setOpenId]        = useState(routine?.items?.[0]?.exercise_id ?? null);
  const [restTimers,    setRestTimers]    = useState({});
  const [exitSheet,     setExitSheet]     = useState(false);
  const [pickerOpen,    setPickerOpen]    = useState(false);
  const [summary,       setSummary]       = useState(null); // { sets, duration }
  // Quick workout: exercises added on-the-fly (empty routine only)
  const [quickItems,    setQuickItems]    = useState([]);
  const [suggestionsMap, setSuggestionsMap] = useState(new Map());

  // Fetch weight suggestions once on mount — PRO only.
  // Effective entitlement: /api/coach/suggestions sits behind requirePro, so
  // gating on the raw flag would silently give complimentary users no
  // suggestions at all on an endpoint they're allowed to call.
  useEffect(() => {
    if (!user?.is_pro_effective) return;
    authFetch('/api/coach/suggestions')
      .then(r => r.json())
      .then(json => {
        if (!json.success) return;
        const map = new Map();
        for (const s of json.suggestions) map.set(s.exercise_id, s);
        setSuggestionsMap(map);
      })
      .catch(() => {});
  }, [user?.is_pro_effective]);

  // ── Pause tracking (shared by exit sheet + save-and-continue) ─
  const pauseStartRef  = useRef(null);
  const totalPausedRef = useRef(0);

  // Restore pause offset after "Save & Continue Later"
  useEffect(() => {
    try {
      const meta = JSON.parse(localStorage.getItem('atlas_workout_meta') || 'null');
      if (meta?.savedAt) {
        totalPausedRef.current = meta.totalPausedMs + (Date.now() - meta.savedAt);
        localStorage.removeItem('atlas_workout_meta');
      }
    } catch {}
  }, []);

  function handleExitOpen() {
    pauseStartRef.current = Date.now();
    setExitSheet(true);
  }

  function handleKeepGoing() {
    if (pauseStartRef.current) {
      totalPausedRef.current += Date.now() - pauseStartRef.current;
      pauseStartRef.current = null;
    }
    setExitSheet(false);
  }

  // ── Workout elapsed timer (pauses while exit sheet is open) ──
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!activeSession || exitSheet) return;
    const start = activeSession.started_at;
    const tick  = () => setElapsed(Math.floor((Date.now() - start - totalPausedRef.current) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [activeSession?.started_at, exitSheet]);

  // ── Rest timers tick (pauses while exit sheet is open) ───────
  useEffect(() => {
    if (exitSheet) return;
    const hasActive = Object.values(restTimers).some(v => v > 0);
    if (!hasActive) return;
    const id = setTimeout(() => {
      setRestTimers(prev => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (next[k] > 0) next[k] -= 1;
        }
        return next;
      });
    }, 1000);
    return () => clearTimeout(id);
  }, [restTimers, exitSheet]);

  // ── Actions ──────────────────────────────────────────────────

  // Logs a set — no rest timer side effect (used by SupersetBlock)
  async function logASet(item, { reps, weight_kg, set_number }) {
    return await logSet({
      exercise_id:   item.exercise_id,
      exercise_name: item.exercise_name,
      muscle_group:  item.muscle_group,
      set_number,
      reps,
      weight_kg,
    });
  }

  // Logs a set + starts per-exercise rest timer (used by regular ExerciseBlock)
  async function handleLog(item, { reps, weight_kg, set_number }) {
    const result = await logASet(item, { reps, weight_kg, set_number });
    if (!result?.error) {
      setRestTimers(prev => ({ ...prev, [item.exercise_id]: item.rest_secs || 60 }));
    }
    return result;
  }

  function handlePickExercise(exercise) {
    // Prevent duplicates
    if (quickItems.some(i => i.exercise_id === exercise.id)) return;
    const newItem = {
      id:            exercise.id,
      exercise_id:   exercise.id,
      exercise_name: exercise.exercise_name,
      muscle_group:  exercise.muscle_group,
      sets:          3,
      reps:          10,
      weight_kg:     null,
      rest_secs:     60,
    };
    setQuickItems(prev => [...prev, newItem]);
    setOpenId(exercise.id);
    setPickerOpen(false);
  }

  function handleSkipRest(exerciseId) {
    setRestTimers(prev => ({ ...prev, [exerciseId]: 0 }));
  }

  async function handleFinish() {
    // Capture before finishSession clears them
    const setsSnapshot = [...loggedSets];
    const durationSnapshot = elapsed + 15 * 60;
    const { error } = await finishSession();
    if (!error) {
      localStorage.removeItem(ROUTINE_KEY);
      setSummary({ sets: setsSnapshot, duration: durationSnapshot });
    }
  }

  async function handleDiscard() {
    await discardSession();
    localStorage.removeItem(ROUTINE_KEY);
    localStorage.removeItem('atlas_workout_meta');
    navigate('/workouts');
  }

  const totalSets = loggedSets.length;

  // ─────────────────────────────────────────────────────────────
  // No routine fallback
  // ─────────────────────────────────────────────────────────────

  if (!routine) {
    return (
      <div className={styles.page}>
        <div className={styles.noRoutine}>
          <p className={styles.noRoutineTitle}>No workout selected</p>
          <p className={styles.noRoutineHint}>Go back to Home and tap START WORKOUT.</p>
          <button className={styles.goBackBtn} onClick={() => navigate('/')}>← Back to Home</button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────

  return (
    <div className={styles.page}>

      {/* ── Sticky header ─────────────────────────────────────── */}
      <header className={styles.header}>
        <button className={styles.saveExitBtn} onClick={handleExitOpen}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          EXIT
        </button>
        <div className={styles.headerCenter}>
          <span className={styles.routineName}>{routine.name.toUpperCase()}</span>
          <span className={styles.timer}>{formatTime(elapsed)}</span>
        </div>
        <button className={styles.finishBtn} onClick={handleFinish} disabled={isLogging || (totalSets === 0 && routine.items.length > 0)}>
          FINISH
        </button>
      </header>

      {/* ── Exercise list ─────────────────────────────────────── */}
      <div className={styles.body}>
        {routine.items.length === 0 && (
          <>
            {/* ── Quick workout exercise blocks ────────────────── */}
            {quickItems.map((item, idx) => (
              <ExerciseBlock
                key={item.exercise_id}
                item={{
                  ...item,
                  _open:     openId === item.exercise_id,
                  _hasNext:  idx < quickItems.length - 1,
                  _onToggle: () => setOpenId(prev => prev === item.exercise_id ? null : item.exercise_id),
                }}
                loggedSets={loggedSets}
                isLogging={isLogging}
                onLog={handleLog}
                onDeleteSet={deleteSet}
                restRemaining={restTimers[item.exercise_id] ?? 0}
                onSkipRest={() => handleSkipRest(item.exercise_id)}
                onNextExercise={() => {
                  if (idx < quickItems.length - 1) setOpenId(quickItems[idx + 1].exercise_id);
                }}
                suggestion={suggestionsMap.get(item.exercise_id)}
                weightUnit={weightUnit}
              />
            ))}

            {/* ── Add exercise button ──────────────────────────── */}
            <div className={styles.emptyWorkout}>
              <button className={styles.logExerciseBtn} onClick={() => setPickerOpen(true)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                ADD EXERCISE
              </button>
              {quickItems.length === 0 && (
                <p className={styles.emptyWorkoutHint}>Tap ADD EXERCISE to start your workout</p>
              )}
            </div>
          </>
        )}
        {groupItems(routine.items, routine.superset_groups).map((entry, idx, grouped) => {
          if (entry.type === 'regular') {
            const { item } = entry;
            return (
              <ExerciseBlock
                key={item.id}
                item={{
                  ...item,
                  _open:     openId === item.exercise_id,
                  _hasNext:  idx < grouped.length - 1,
                  _onToggle: () => setOpenId(prev => prev === item.exercise_id ? null : item.exercise_id),
                }}
                loggedSets={loggedSets}
                isLogging={isLogging}
                onLog={handleLog}
                onDeleteSet={deleteSet}
                restRemaining={restTimers[item.exercise_id] ?? 0}
                onSkipRest={() => handleSkipRest(item.exercise_id)}
                onNextExercise={() => {
                  if (idx < grouped.length - 1) {
                    const next   = grouped[idx + 1];
                    const nextId = next.type === 'regular' ? next.item.exercise_id : next.items[0].exercise_id;
                    setOpenId(nextId);
                  }
                }}
                suggestion={suggestionsMap.get(item.exercise_id)}
                weightUnit={weightUnit}
              />
            );
          }
          // superset group
          const ssKey = `ss_${entry.groupId}`;
          return (
            <SupersetBlock
              key={entry.groupId}
              groupId={entry.groupId}
              label={entry.label}
              group={entry.group}
              items={entry.items}
              loggedSets={loggedSets}
              isLogging={isLogging}
              onLog={logASet}
              onRoundComplete={restSecs => setRestTimers(prev => ({ ...prev, [ssKey]: restSecs }))}
              onDeleteSet={deleteSet}
              restRemaining={restTimers[ssKey] ?? 0}
              onSkipRest={() => handleSkipRest(ssKey)}
              weightUnit={weightUnit}
            />
          );
        })}

        {totalSets > 0 && (
          <p className={styles.totalSets}>{totalSets} set{totalSets !== 1 ? 's' : ''} logged</p>
        )}

      </div>

      {/* ── Quick log picker (empty workout mode) ─────────────── */}
      {pickerOpen && (
        <QuickLogPicker
          pickedIds={new Set(quickItems.map(i => i.exercise_id))}
          onPick={handlePickExercise}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {/* ── Post-workout summary overlay ──────────────────────── */}
      {summary && (
        <WorkoutSummaryOverlay
          sets={summary.sets}
          duration={summary.duration}
          routineName={routine.name}
          onContinue={() => navigate('/history')}
        />
      )}

      {/* ── Exit confirmation sheet ────────────────────────────── */}
      {exitSheet && (
        <>
          <div className={styles.sheetOverlay} onClick={handleKeepGoing} />
          <div className={styles.sheet}>
            <div className={styles.sheetHandle} />
            <h2 className={styles.sheetTitle}>Exit Workout?</h2>
            <p className={styles.sheetSub}>
              {totalSets > 0
                ? `You've logged ${totalSets} set${totalSets !== 1 ? 's' : ''} so far.`
                : 'No sets logged yet.'}
            </p>

            <div className={styles.sheetActions}>
              <button className={styles.sheetSaveBtn} onClick={() => {
                const totalPausedMs = totalPausedRef.current + (Date.now() - (pauseStartRef.current ?? Date.now()));
                localStorage.setItem('atlas_workout_meta', JSON.stringify({ totalPausedMs, savedAt: Date.now() }));
                navigate('/');
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                  <polyline points="17 21 17 13 7 13 7 21"/>
                  <polyline points="7 3 7 8 15 8"/>
                </svg>
                Save &amp; Continue Later
              </button>

              <button className={styles.sheetDiscardBtn} onClick={handleDiscard}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  <path d="M10 11v6M14 11v6"/>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                </svg>
                Discard Workout
              </button>

              <button className={styles.sheetCancelBtn} onClick={handleKeepGoing}>
                Keep Going
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
