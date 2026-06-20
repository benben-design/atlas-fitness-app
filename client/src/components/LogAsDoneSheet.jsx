// client/src/components/LogAsDoneSheet.jsx
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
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
// Per-set helpers
// ─────────────────────────────────────────────────────────────

// An item is "custom" when its per-set details diverge from the
// uniform reps/weight (i.e. the user actually edited a set).
function isCustomItem(item) {
  const sd = item.setDetails;
  if (!sd || sd.length === 0) return false;
  return sd.some(
    s => Number(s.reps) !== Number(item.reps) || String(s.weight ?? '') !== String(item.weight ?? ''),
  );
}

// Build a per-set array of `count` rows: keep existing rows, pad new
// ones from the last row (or the uniform value), truncate extras.
function buildDetails(item, count) {
  const base     = item.setDetails ?? [];
  const fallback = { reps: item.reps, weight: item.weight };
  return Array.from({ length: count }, (_, i) => ({ ...(base[i] ?? base[base.length - 1] ?? fallback) }));
}

// ─────────────────────────────────────────────────────────────
// ExerciseCard — single exercise row (used standalone + in superset)
// ─────────────────────────────────────────────────────────────

function ExerciseCard({
  item, idx, excluded, onToggleExclude, onUpdate, weightUnit,
  inSuperset, orderNum, expanded, onToggleExpand, effSets, onUpdateSetDetail, onReset,
}) {
  const isExcluded   = excluded.has(item.id);
  const isDuration   = item.rep_type === 'duration';
  const repLabel     = isDuration ? 'SECS' : 'REPS';
  const repMin       = isDuration ? '15'  : '1';
  const repMax       = isDuration ? '300' : '100';
  const repStep      = isDuration ? '15'  : '1';
  const repFallback  = isDuration ? 15    : 1;
  const custom       = isCustomItem(item);
  // Controls row is only meaningful when it has something to show
  const showControls = !inSuperset || !expanded;

  return (
    <div className={`${styles.exCard} ${isExcluded ? styles.exCardExcluded : ''} ${inSuperset ? styles.exCardInSuperset : ''}`}>
      {orderNum != null && (
        <span className={styles.ssOrderBadge}>{orderNum}</span>
      )}
      <div className={`${styles.exCardBody} ${inSuperset ? styles.exCardBodyInSuperset : ''}`}>
        <div className={styles.exCardTop}>
          <button
            type="button"
            className={styles.exInfoBtn}
            onClick={() => { if (!isExcluded) onToggleExpand(item); }}
          >
            <span className={styles.exInfo}>
              <span className={styles.exMuscle}>{item.muscle_group?.toUpperCase()}</span>
              <span className={styles.exName}>{item.exercise_name}</span>
            </span>
            {!isExcluded && (
              <ChevronDown
                size={16}
                className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`}
                aria-hidden="true"
              />
            )}
          </button>
          <button
            className={styles.excludeBtn}
            onClick={() => onToggleExclude(item.id)}
            aria-label={isExcluded ? 'Include exercise' : 'Skip exercise'}
          >
            {isExcluded ? '↩' : '✕'}
          </button>
        </div>

        {!isExcluded && showControls && (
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

            {!expanded && !custom && (
              <>
                <div className={styles.controlGroup}>
                  <span className={styles.controlLabel}>{repLabel}</span>
                  <input
                    className={styles.controlInput}
                    type="number"
                    inputMode="numeric"
                    min={repMin}
                    max={repMax}
                    step={repStep}
                    value={item.reps}
                    onChange={e => onUpdate(idx, 'reps', parseInt(e.target.value) || repFallback)}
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
              </>
            )}

            {!expanded && custom && (
              <button className={styles.customSummary} onClick={() => onToggleExpand(item)}>
                Custom sets · tap to edit
              </button>
            )}
          </div>
        )}

        {!isExcluded && expanded && (
          <div className={styles.setList}>
            {Array.from({ length: effSets }).map((_, i) => {
              const sd = item.setDetails?.[i] ?? { reps: item.reps, weight: item.weight };
              return (
                <div className={styles.setRow} key={i}>
                  <span className={styles.setNum}>SET {i + 1}</span>
                  <div className={styles.setField}>
                    <span className={styles.setFieldLabel}>{repLabel}</span>
                    <input
                      className={styles.setInput}
                      type="number"
                      inputMode="numeric"
                      min={repMin}
                      max={repMax}
                      step={repStep}
                      value={sd.reps}
                      onChange={e => onUpdateSetDetail(idx, i, 'reps', parseInt(e.target.value) || repFallback)}
                      onFocus={e => e.target.select()}
                    />
                  </div>
                  <div className={styles.setField}>
                    <span className={styles.setFieldLabel}>{weightUnit.toUpperCase()}</span>
                    <input
                      className={styles.setInput}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.5"
                      placeholder="—"
                      value={sd.weight}
                      onChange={e => onUpdateSetDetail(idx, i, 'weight', e.target.value)}
                      onFocus={e => e.target.select()}
                    />
                  </div>
                </div>
              );
            })}
            {custom && (
              <button className={styles.resetLink} onClick={() => onReset(idx)}>
                Reset — same for all sets
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SupersetBlock — orange-bordered group container
// ─────────────────────────────────────────────────────────────

function SupersetBlock({
  segment, excluded, onToggleExclude, onUpdate, weightUnit, settings, onUpdateSettings,
  expandedIds, onToggleExpand, onUpdateSetDetail, onReset,
}) {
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
          expanded={expandedIds.has(item.id)}
          onToggleExpand={onToggleExpand}
          effSets={rounds}
          onUpdateSetDetail={onUpdateSetDetail}
          onReset={onReset}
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
  const [expandedIds, setExpandedIds] = useState(new Set()); // item ids shown as per-set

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

  // Effective set count for an item (superset → shared rounds, else its own sets)
  function effSetsForItem(item) {
    return item.superset_group_id
      ? (supersetSettings.get(item.superset_group_id)?.rounds ?? item.sets)
      : item.sets;
  }

  function updateSupersetSetting(groupId, field, value) {
    setSupersetSettings(prev => {
      const next = new Map(prev);
      next.set(groupId, { ...next.get(groupId), [field]: value });
      return next;
    });
    // Keep any per-set rows of this group's members in sync with the round count
    if (field === 'rounds') {
      setEditItems(prev => prev.map(it =>
        it.superset_group_id === groupId && it.setDetails
          ? { ...it, setDetails: buildDetails(it, value) }
          : it,
      ));
    }
  }

  function toggleExclude(itemId) {
    setExcluded(prev => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  }

  function updateItem(idx, field, value) {
    setEditItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };
      // Resizing the set count rebuilds per-set rows (keep existing, pad/truncate)
      if (field === 'sets' && item.setDetails) {
        updated.setDetails = buildDetails(updated, value);
      }
      return updated;
    }));
  }

  // ── Per-set editing ────────────────────────────────────────
  function toggleExpand(item) {
    const idx = editItems.findIndex(it => it.id === item.id);
    if (idx === -1) return;

    if (expandedIds.has(item.id)) {
      // Collapsing — drop per-set rows if they never diverged from uniform
      setEditItems(prev => prev.map((it, i) => {
        if (i !== idx) return it;
        if (it.setDetails && !isCustomItem(it)) {
          const { setDetails, ...rest } = it;
          return rest;
        }
        return it;
      }));
      setExpandedIds(prev => { const next = new Set(prev); next.delete(item.id); return next; });
    } else {
      // Expanding — seed per-set rows from the uniform values
      const count = effSetsForItem(item);
      setEditItems(prev => prev.map((it, i) =>
        i === idx ? { ...it, setDetails: buildDetails(it, count) } : it,
      ));
      setExpandedIds(prev => { const next = new Set(prev); next.add(item.id); return next; });
    }
  }

  function updateSetDetail(idx, setIndex, field, value) {
    setEditItems(prev => prev.map((it, i) => {
      if (i !== idx) return it;
      const sd = (it.setDetails ?? []).map((s, k) => k === setIndex ? { ...s, [field]: value } : s);
      return { ...it, setDetails: sd };
    }));
  }

  // Revert an exercise to a single uniform value for every set
  function resetItemSets(idx) {
    const id = editItems[idx]?.id;
    setEditItems(prev => prev.map((it, i) => {
      if (i !== idx) return it;
      const { setDetails, ...rest } = it;
      return rest;
    }));
    if (id != null) setExpandedIds(prev => { const next = new Set(prev); next.delete(id); return next; });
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
        // Superset items use the shared rounds count; regular items use their own sets
        const setsCount = item.superset_group_id
          ? (supersetSettings.get(item.superset_group_id)?.rounds ?? item.sets)
          : item.sets;
        // Per-set details take over when present (and length matches the count)
        const details = item.setDetails && item.setDetails.length === setsCount ? item.setDetails : null;

        for (let n = 1; n <= setsCount; n++) {
          const srcReps   = details ? details[n - 1].reps   : item.reps;
          const srcWeight = details ? details[n - 1].weight : item.weight;
          const weight_kg = srcWeight && parseFloat(srcWeight) > 0
            ? toKg(srcWeight, weightUnit)
            : null;
          await authFetch('/api/workouts/sets', {
            method: 'POST',
            body: JSON.stringify({
              session_id,
              exercise_id:   item.exercise_id,
              exercise_name: item.exercise_name,
              muscle_group:  item.muscle_group,
              set_number:    n,
              reps:          srcReps,
              weight_kg,
            }),
          });
          loggedSets.push({
            exercise_id:   item.exercise_id,
            exercise_name: item.exercise_name,
            muscle_group:  item.muscle_group,
            reps:          srcReps,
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
                    expanded={expandedIds.has(seg.item.id)}
                    onToggleExpand={toggleExpand}
                    effSets={seg.item.sets}
                    onUpdateSetDetail={updateSetDetail}
                    onReset={resetItemSets}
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
                    expandedIds={expandedIds}
                    onToggleExpand={toggleExpand}
                    onUpdateSetDetail={updateSetDetail}
                    onReset={resetItemSets}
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
