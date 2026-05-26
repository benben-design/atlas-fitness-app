// client/src/components/LogAsDoneSheet.jsx
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { authFetch } from '../lib/api.js';
import { displayWeight, toKg } from '../lib/units.js';
import { useDragDismiss } from '../hooks/useDragDismiss.js';
import styles from './LogAsDoneSheet.module.css';

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function buildSegments(items, supersetGroups) {
  const groupMap = new Map((supersetGroups || []).map(g => [g.id, g]));
  const result = [];
  for (const item of items) {
    if (!item.superset_group_id) {
      result.push({ type: 'item', item });
    } else {
      const last = result[result.length - 1];
      if (last?.type === 'superset' && last.groupId === item.superset_group_id) {
        last.items.push(item);
      } else {
        result.push({
          type:    'superset',
          groupId: item.superset_group_id,
          group:   groupMap.get(item.superset_group_id) ?? { rest_secs: 60 },
          items:   [item],
        });
      }
    }
  }
  return result;
}

// ─────────────────────────────────────────────────────────────
// ExerciseCard — single exercise row (used standalone + in superset)
// ─────────────────────────────────────────────────────────────

function ExerciseCard({ item, idx, excluded, onToggleExclude, onUpdate, weightUnit, inSuperset, orderNum }) {
  const isExcluded = excluded.has(item.id);

  return (
    <div className={`${styles.exCard} ${isExcluded ? styles.exCardExcluded : ''} ${inSuperset ? styles.exCardInSuperset : ''}`}>
      {orderNum != null && (
        <span className={styles.ssOrderBadge}>{orderNum}</span>
      )}
      <div className={`${styles.exCardBody} ${inSuperset ? styles.exCardBodyInSuperset : ''}`}>
        <div className={styles.exCardTop}>
          <div className={styles.exInfo}>
            <span className={styles.exMuscle}>{item.muscle_group?.toUpperCase()}</span>
            <span className={styles.exName}>{item.exercise_name}</span>
          </div>
          <button
            className={styles.excludeBtn}
            onClick={() => onToggleExclude(item.id)}
            aria-label={isExcluded ? 'Include exercise' : 'Skip exercise'}
          >
            {isExcluded ? '↩' : '✕'}
          </button>
        </div>

      {!isExcluded && (
        <div className={styles.exControls}>
          {!inSuperset && (
            <div className={styles.controlGroup}>
              <span className={styles.controlLabel}>SETS</span>
              <div className={styles.stepper}>
                <button
                  className={styles.stepperBtn}
                  onClick={() => onUpdate(idx, 'sets', Math.max(1, item.sets - 1))}
                >−</button>
                <span className={styles.stepperVal}>{item.sets}</span>
                <button
                  className={styles.stepperBtn}
                  onClick={() => onUpdate(idx, 'sets', Math.min(20, item.sets + 1))}
                >+</button>
              </div>
            </div>
          )}

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>{item.rep_type === 'duration' ? 'SECS' : 'REPS'}</span>
            <input
              className={styles.controlInput}
              type="number"
              inputMode="numeric"
              min={item.rep_type === 'duration' ? '15' : '1'}
              max={item.rep_type === 'duration' ? '300' : '100'}
              step={item.rep_type === 'duration' ? '15' : '1'}
              value={item.reps}
              onChange={e => onUpdate(idx, 'reps', parseInt(e.target.value) || (item.rep_type === 'duration' ? 15 : 1))}
              onFocus={e => e.target.select()}
            />
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>{weightUnit.toUpperCase()}</span>
            <input
              className={styles.controlInput}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              placeholder="—"
              value={item.weight}
              onChange={e => onUpdate(idx, 'weight', e.target.value)}
              onFocus={e => e.target.select()}
            />
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SupersetBlock — orange-bordered group container
// ─────────────────────────────────────────────────────────────

function SupersetBlock({ segment, excluded, onToggleExclude, onUpdate, weightUnit, settings, onUpdateSettings }) {
  const { items } = segment;
  const rounds   = settings?.rounds    ?? items[0]?.sets ?? 3;
  const restSecs = settings?.rest_secs ?? segment.group?.rest_secs ?? 60;

  return (
    <div className={styles.supersetBlock}>
      <div className={styles.supersetHeader}>
        <span className={styles.supersetLabel}>Superset</span>
        <div className={styles.supersetHeaderControls}>
          <div className={styles.supersetControlGroup}>
            <span className={styles.supersetControlLabel}>ROUNDS</span>
            <div className={styles.stepper}>
              <button
                className={styles.stepperBtn}
                onClick={() => onUpdateSettings(segment.groupId, 'rounds', Math.max(1, rounds - 1))}
              >−</button>
              <span className={styles.stepperVal}>{rounds}</span>
              <button
                className={styles.stepperBtn}
                onClick={() => onUpdateSettings(segment.groupId, 'rounds', Math.min(20, rounds + 1))}
              >+</button>
            </div>
          </div>
          <div className={styles.supersetControlGroup}>
            <span className={styles.supersetControlLabel}>REST</span>
            <div className={styles.stepper}>
              <button
                className={styles.stepperBtn}
                onClick={() => onUpdateSettings(segment.groupId, 'rest_secs', Math.max(15, restSecs - 15))}
              >−</button>
              <span className={styles.stepperValWide}>{restSecs}s</span>
              <button
                className={styles.stepperBtn}
                onClick={() => onUpdateSettings(segment.groupId, 'rest_secs', Math.min(600, restSecs + 15))}
              >+</button>
            </div>
          </div>
        </div>
      </div>
      {items.map((item, i) => (
        <ExerciseCard
          key={`item-${item._flatIdx}`}
          item={item}
          idx={item._flatIdx}
          excluded={excluded}
          onToggleExclude={onToggleExclude}
          onUpdate={onUpdate}
          weightUnit={weightUnit}
          inSuperset
          orderNum={i + 1}
        />
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// LogAsDoneSheet
// ─────────────────────────────────────────────────────────────

export default function LogAsDoneSheet({ routine, onClose, onSuccess, weightUnit }) {
  const [phase, setPhase] = useState('confirm'); // 'confirm' | 'edit' | 'logging'
  const [error, setError] = useState(null);
  const { elementRef, handleRef, backdropRef } = useDragDismiss({ onClose });

  const [excluded, setExcluded] = useState(new Set());

  const [editItems, setEditItems] = useState(
    (routine.items || []).map(item => ({
      id:                item.id,
      exercise_id:       item.exercise_id,
      exercise_name:     item.exercise_name,
      muscle_group:      item.muscle_group,
      superset_group_id: item.superset_group_id ?? null,
      rep_type:          item.rep_type ?? 'reps',
      sets:              item.sets  ?? 3,
      reps:              item.reps  ?? (item.rep_type === 'duration' ? 30 : 10),
      weight:            item.weight_kg ? String(displayWeight(item.weight_kg, weightUnit)) : '',
    }))
  );

  // Superset-level settings: rounds + rest, keyed by groupId
  const [supersetSettings, setSupersetSettings] = useState(() => {
    const map = new Map();
    for (const seg of buildSegments(routine.items || [], routine.superset_groups ?? [])) {
      if (seg.type === 'superset') {
        map.set(seg.groupId, {
          rounds:    seg.items[0]?.sets ?? 3,
          rest_secs: seg.group?.rest_secs ?? 60,
        });
      }
    }
    return map;
  });

  function updateSupersetSetting(groupId, field, value) {
    setSupersetSettings(prev => {
      const next = new Map(prev);
      next.set(groupId, { ...next.get(groupId), [field]: value });
      return next;
    });
  }

  function toggleExclude(itemId) {
    setExcluded(prev => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  }

  function updateItem(idx, field, value) {
    setEditItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  }

  // ── Core logging logic ─────────────────────────────────────
  async function logWorkout(items) {
    const activeItems = items.filter(i => !excluded.has(i.id));
    setPhase('logging');
    setError(null);
    const startedAt = Date.now();
    try {
      const sessionRes  = await authFetch('/api/workouts/sessions', { method: 'POST' });
      const sessionJson = await sessionRes.json();
      if (!sessionJson.data?.session_id) throw new Error();
      const { session_id } = sessionJson.data;

      const loggedSets = [];
      for (const item of activeItems) {
        const weight_kg = item.weight && parseFloat(item.weight) > 0
          ? toKg(item.weight, weightUnit)
          : null;
        // Superset items use the shared rounds count; regular items use their own sets
        const setsCount = item.superset_group_id
          ? (supersetSettings.get(item.superset_group_id)?.rounds ?? item.sets)
          : item.sets;
        for (let n = 1; n <= setsCount; n++) {
          await authFetch('/api/workouts/sets', {
            method: 'POST',
            body: JSON.stringify({
              session_id,
              exercise_id:   item.exercise_id,
              exercise_name: item.exercise_name,
              muscle_group:  item.muscle_group,
              set_number:    n,
              reps:          item.reps,
              weight_kg,
            }),
          });
          loggedSets.push({
            exercise_id:   item.exercise_id,
            exercise_name: item.exercise_name,
            muscle_group:  item.muscle_group,
            reps:          item.reps,
            weight_kg,
          });
        }
      }

      await authFetch(`/api/workouts/sessions/${session_id}/finish`, { method: 'PATCH' });
      onClose();
      onSuccess({ sets: loggedSets });
    } catch {
      setError('Something went wrong. Please try again.');
      setPhase('edit');
    }
  }

  const isLogging = phase === 'logging';
  const taggedItems = editItems.map((item, flatIdx) => ({ ...item, _flatIdx: flatIdx }));
  const segments    = buildSegments(taggedItems, routine.superset_groups ?? []);

  // ── Render ─────────────────────────────────────────────────
  return createPortal(
    <>
      <div className={styles.overlay} ref={backdropRef} onClick={onClose} />
      <div className={styles.sheet} ref={elementRef}>
        <div className={styles.dragZone} ref={handleRef}>
          <div className={styles.handle} />
        </div>

        {/* ── Phase: Confirm ──────────────────────────────── */}
        {phase === 'confirm' && (
          <div className={styles.confirmBody}>
            <span className={styles.routineTag}>{routine.name}</span>
            <h2 className={styles.title}>LOG AS DONE</h2>
            <p className={styles.subtitle}>Did everything go as planned?</p>

            <div className={styles.confirmBtns}>
              <button
                className={styles.primaryBtn}
                onClick={() => logWorkout(editItems)}
              >
                AS PLANNED
              </button>
              <button
                className={styles.secondaryBtn}
                onClick={() => setPhase('edit')}
              >
                REVIEW & EDIT
              </button>
            </div>
          </div>
        )}

        {/* ── Phase: Edit / Logging ────────────────────────── */}
        {(phase === 'edit' || phase === 'logging') && (
          <div className={styles.editBody}>
            <div className={styles.editTop}>
              <button className={styles.backBtn} onClick={() => setPhase('confirm')}>
                ← Back
              </button>
              <span className={styles.routineTag}>{routine.name}</span>
            </div>
            <h2 className={styles.title}>REVIEW & EDIT</h2>
            <p className={styles.subtitle}>Adjust what you actually did</p>

            {/* Scrollable exercise list */}
            <div className={styles.exerciseList}>
              {segments.map((seg, segIdx) =>
                seg.type === 'item' ? (
                  <ExerciseCard
                    key={`item-${seg.item._flatIdx}`}
                    item={seg.item}
                    idx={seg.item._flatIdx}
                    excluded={excluded}
                    onToggleExclude={toggleExclude}
                    onUpdate={updateItem}
                    weightUnit={weightUnit}
                  />
                ) : (
                  <SupersetBlock
                    key={`ss-${segIdx}`}
                    segment={seg}
                    excluded={excluded}
                    onToggleExclude={toggleExclude}
                    onUpdate={updateItem}
                    weightUnit={weightUnit}
                    settings={supersetSettings.get(seg.groupId)}
                    onUpdateSettings={updateSupersetSetting}
                  />
                )
              )}
            </div>

            {/* Sticky footer */}
            <div className={styles.editFooter}>
              {error && <p className={styles.error}>{error}</p>}
              <button
                className={styles.primaryBtn}
                onClick={() => logWorkout(editItems)}
                disabled={isLogging}
              >
                {isLogging ? 'LOGGING…' : 'LOG WORKOUT'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body
  );
}
