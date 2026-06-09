// client/src/pages/WorkoutDetailPage.jsx
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate }           from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Info, X } from 'lucide-react';
import {
  fetchRoutine, updateRoutine, updateItem, deleteItem, reorderItems,
  addItem, createSupersetGroup, updateSupersetGroup, deleteSupersetGroup,
} from '../api/routines.js';
import ExercisePicker       from '../components/ExercisePicker.jsx';
import ExerciseDetailSheet  from '../components/ExerciseDetailSheet.jsx';
import { useAuth }          from '../hooks/useAuth.jsx';
import { displayWeight, toKg } from '../lib/units.js';
import styles         from './WorkoutDetailPage.module.css';

const GRIP_LABELS = {
  pronation:  'PRO',
  supination: 'SUP',
  neutral:    'HAM',
  mixed:      'MIX',
};

// ─────────────────────────────────────────────────────────────
// Skeleton
// ─────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <>
      <div className={styles.skeletonTitle} />
      {[0, 1, 2].map(i => (
        <div key={i} className={styles.skeletonCard}>
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLineShort} />
        </div>
      ))}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// RenameInput — inline title edit
// ─────────────────────────────────────────────────────────────

function RenameInput({ name, workoutId, onSave }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue]     = useState(name);

  async function commit() {
    const trimmed = value.trim();
    if (!trimmed || trimmed === name) { setValue(name); setEditing(false); return; }
    const res  = await updateRoutine(workoutId, { name: trimmed });
    const json = await res.json();
    if (json.success) { onSave(trimmed); }
    else { setValue(name); }
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        className={styles.renameInput}
        value={value}
        onChange={e => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setValue(name); setEditing(false); } }}
        autoFocus
        maxLength={150}
      />
    );
  }

  return (
    <h1
      className={styles.workoutTitle}
      onClick={() => setEditing(true)}
      title="Click to rename"
    >
      {name}
      <span className={styles.editHint}>✎</span>
    </h1>
  );
}

// ─────────────────────────────────────────────────────────────
// buildSegments — groups sorted items into regular / superset blocks
// ─────────────────────────────────────────────────────────────

function buildSegments(items, groupMap) {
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
          group:   groupMap.get(item.superset_group_id) ?? { id: item.superset_group_id, rest_secs: 60 },
          items:   [item],
        });
      }
    }
  }
  return result;
}

// ─────────────────────────────────────────────────────────────
// SupersetGroup — wrapper block for grouped exercises
// ─────────────────────────────────────────────────────────────

function SupersetGroup({ segment, onUpdate, onDelete, onDissolve, onUpdateRest, onUpdateSets }) {
  const { group, items } = segment;
  const sets     = items[0]?.sets ?? 3;
  const restSecs = group.rest_secs ?? 60;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `ss-${segment.groupId}` });

  const style = {
    transform:   CSS.Transform.toString(transform && { ...transform, scaleX: 1, scaleY: 1 }),
    transition,
    opacity:     isDragging ? 0.4 : 1,
    zIndex:      isDragging ? 1 : 'auto',
    touchAction: isDragging ? 'none' : 'pan-y',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.supersetBlock} ${isDragging ? styles.supersetBlockDragging : ''}`}
      {...attributes}
      {...listeners}
    >
      {/* Header */}
      <div className={styles.supersetHeader}>
        <div className={styles.supersetHeaderTop}>
          <span className={styles.supersetLabel}>Superset</span>
          <button
            className={styles.supersetDissolveBtn}
            onClick={() => onDissolve(group.id)}
            title="Remove superset grouping (exercises stay)"
          >
            Dissolve
          </button>
        </div>
        <div className={styles.supersetHeaderControls}>
          <div className={styles.supersetControlGroup}>
            <span className={styles.supersetControlLabel}>SETS</span>
            <div className={styles.supersetStepper}>
              <button className={styles.supersetStepperBtn} onClick={() => onUpdateSets(group.id, Math.max(1, sets - 1))}>−</button>
              <span className={styles.supersetStepperVal}>{sets}</span>
              <button className={styles.supersetStepperBtn} onClick={() => onUpdateSets(group.id, Math.min(20, sets + 1))}>+</button>
            </div>
          </div>
          <div className={styles.supersetControlGroup}>
            <span className={styles.supersetControlLabel}>REST</span>
            <div className={styles.supersetStepper}>
              <button className={styles.supersetStepperBtn} onClick={() => onUpdateRest(group.id, Math.max(15, restSecs - 15))}>−</button>
              <span className={styles.supersetStepperValWide}>{restSecs}s</span>
              <button className={styles.supersetStepperBtn} onClick={() => onUpdateRest(group.id, Math.min(600, restSecs + 15))}>+</button>
            </div>
          </div>
        </div>
      </div>

      {/* Items */}
      {items.map((item, idx) => (
        <SortableItemRow
          key={item.id}
          item={item}
          inSuperset
          orderNum={idx + 1}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SortableItemRow — drag-to-reorder exercise row
// ─────────────────────────────────────────────────────────────

function SortableItemRow({ item, onUpdate, onDelete, inSuperset = false, orderNum }) {
  const { user }   = useAuth();
  const weightUnit = user?.weight_unit ?? 'kg';

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  // Items inside a superset are not individually sortable — the whole superset moves as one
  const style = inSuperset ? {} : {
    transform:   CSS.Transform.toString(transform && { ...transform, scaleX: 1, scaleY: 1 }),
    transition,
    opacity:     isDragging ? 0.4 : 1,
    zIndex:      isDragging ? 1 : 'auto',
    touchAction: isDragging ? 'none' : 'pan-y',
  };

  const [expanded,  setExpanded]  = useState(false);
  const [detailEx,  setDetailEx]  = useState(null);
  const [sets,      setSets]      = useState(String(item.sets));
  const [reps,      setReps]      = useState(String(item.reps));
  const [rir,       setRir]       = useState(item.rir != null ? item.rir : 2);
  const [repMode,   setRepMode]   = useState(item.rir != null ? 'rir' : 'reps');
  const [weight,    setWeight]    = useState(item.weight_kg != null ? String(displayWeight(item.weight_kg, weightUnit)) : '');
  const [rest,      setRest]      = useState(String(item.rest_secs));
  const [notes,     setNotes]     = useState(item.notes ?? '');
  const [saving,    setSaving]    = useState(false);
  const [saved,     setSaved]     = useState(false);

  async function handleSave() {
    setSaving(true);
    await onUpdate(item.id, {
      sets:      Number(sets)  || 3,
      reps:      Number(reps)  || 10,
      rir:       repMode === 'rir' ? rir : null,
      weight_kg: weight ? toKg(weight, weightUnit) : null,
      rest_secs: Number(rest)  || 60,
      notes:     notes.trim() || null,
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 800);
  }

  return (
    <div
      ref={inSuperset ? undefined : setNodeRef}
      style={style}
      className={`${styles.itemRow} ${expanded ? styles.itemRowOpen : ''} ${isDragging ? styles.itemRowDragging : ''} ${inSuperset ? styles.itemRowInSuperset : ''}`}
      {...(inSuperset ? {} : attributes)}
      {...(inSuperset ? {} : listeners)}
    >
      {inSuperset && orderNum != null && (
        <span className={styles.ssOrderBadge}>{orderNum}</span>
      )}
      <div className={`${styles.itemBody} ${inSuperset ? styles.itemBodyInSuperset : ''}`}>
      {/* ── Collapsed header ─────────────────────────────── */}
      <div className={styles.itemHeader}>
        {/* Exercise info — tapping expands the editor */}
        <div className={styles.itemInfo} onClick={() => setExpanded(e => !e)}>
          <span className={styles.itemName}>{item.exercise_name}</span>
          {item.grips?.length > 0 && (
            <span className={styles.itemGrip}>
              grip: {GRIP_LABELS[item.grip ?? 'pronation'] ?? (item.grip ?? 'PRO')}
            </span>
          )}
          <span className={styles.itemMeta}>
            {item.rir != null
              ? `${item.sets} sets · RIR ${item.rir}`
              : item.rep_type === 'duration'
                ? `${item.sets}×${item.reps}s`
                : `${item.sets}×${item.reps}`}
            {item.weight_kg != null && ` · ${displayWeight(item.weight_kg, weightUnit)} ${weightUnit}`}
            {!inSuperset && ` · ${item.rest_secs}s rest`}
          </span>
        </div>

        <div className={styles.rowActions}>
          <button
            className={styles.infoBtn}
            onClick={e => { e.stopPropagation(); setDetailEx(item); }}
            aria-label="Exercise details"
            title="View details"
          ><Info size={15} strokeWidth={2} /></button>
          <button
            className={styles.deleteBtn}
            onClick={e => { e.stopPropagation(); onDelete(item.id); }}
            aria-label="Remove exercise"
          ><X size={15} strokeWidth={2.5} /></button>
        </div>
      </div>

      {detailEx && (
        <ExerciseDetailSheet exercise={detailEx} onClose={() => setDetailEx(null)} />
      )}

      {/* ── Expanded editor ──────────────────────────────── */}
      {expanded && (
        <div className={styles.itemEditor}>
          <div className={styles.editorGrid}>
            {!inSuperset && (
              <label className={styles.editorLabel}>
                Sets
                <input
                  className={styles.editorInput}
                  type="number"
                  min={1}
                  max={20}
                  value={sets}
                  onChange={e => setSets(e.target.value)}
                />
              </label>
            )}
            {item.rep_type === 'duration' ? (
              <label className={styles.editorLabel}>
                Duration (s)
                <input
                  className={styles.editorInput}
                  type="number"
                  min={15}
                  max={300}
                  step={15}
                  value={reps}
                  onChange={e => setReps(e.target.value)}
                />
              </label>
            ) : (
              <label className={styles.editorLabel}>
                <div className={styles.repModeRow}>
                  <button
                    className={`${styles.repModeBtn} ${repMode === 'reps' ? styles.repModeBtnActive : ''}`}
                    onClick={() => setRepMode('reps')}
                    type="button"
                  >Reps</button>
                  <span className={styles.repModeSep}>/</span>
                  <button
                    className={`${styles.repModeBtn} ${repMode === 'rir' ? styles.repModeBtnActive : ''}`}
                    onClick={() => setRepMode('rir')}
                    type="button"
                  >RIR</button>
                </div>
                {repMode === 'reps' ? (
                  <input
                    className={styles.editorInput}
                    type="number"
                    min={1}
                    max={100}
                    value={reps}
                    onChange={e => setReps(e.target.value)}
                  />
                ) : (
                  <input
                    className={styles.editorInput}
                    type="number"
                    min={1}
                    max={4}
                    value={rir}
                    onChange={e => setRir(Number(e.target.value))}
                  />
                )}
              </label>
            )}
            <label className={styles.editorLabel}>
              Weight ({weightUnit})
              <input
                className={styles.editorInput}
                type="number"
                min={0}
                step={0.5}
                placeholder="—"
                value={weight}
                onChange={e => setWeight(e.target.value)}
              />
            </label>
            {!inSuperset && (
              <label className={styles.editorLabel}>
                Rest (s)
                <input
                  className={styles.editorInput}
                  type="number"
                  min={0}
                  step={15}
                  value={rest}
                  onChange={e => setRest(e.target.value)}
                />
              </label>
            )}
          </div>
          <label className={styles.editorLabel} style={{ marginTop: 8 }}>
            Notes
            <input
              className={`${styles.editorInput} ${styles.editorInputFull}`}
              type="text"
              placeholder='e.g. "pause at bottom"'
              maxLength={200}
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </label>
          <button
            className={`${styles.saveBtn} ${saved ? styles.saveBtnDone : ''}`}
            onClick={handleSave}
            disabled={saving}
          >
            {saved ? '✓ Saved' : saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// WorkoutDetailPage
// ─────────────────────────────────────────────────────────────

export default function WorkoutDetailPage() {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [workout,        setWorkout]        = useState(null);
  const [items,          setItems]          = useState([]);
  const [supersetGroups, setSupersetGroups] = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(null);
  const [showPicker,     setShowPicker]     = useState(false);
  const [toast,          setToast]          = useState('');

  // dnd-kit sensors — delay so taps don't accidentally drag on mobile
  const sensors = useSensors(
    useSensor(MouseSensor,   { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor,   { activationConstraint: { delay: 500, tolerance: 8 } }),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetchRoutine(id);
      const json = await res.json();
      if (json.success) {
        setWorkout(json.data);
        setItems(json.data.items);
        setSupersetGroups(json.data.superset_groups ?? []);
      } else {
        setError('Workout not found');
      }
    } catch {
      setError('Could not load workout');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  }

  // ── Rename ────────────────────────────────────────────────

  function handleRename(newName) {
    setWorkout(w => ({ ...w, name: newName }));
  }

  // ── Drag end — operates at segment level so supersets move as one unit ──

  async function handleDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;

    const groupMap = new Map(supersetGroups.map(g => [g.id, g]));
    const segments = buildSegments(items, groupMap);
    const segId    = seg => seg.type === 'item' ? seg.item.id : `ss-${seg.groupId}`;

    const activeIdx = segments.findIndex(seg => segId(seg) === active.id);
    const overIdx   = segments.findIndex(seg => segId(seg) === over.id);
    if (activeIdx === -1 || overIdx === -1) return;

    const newSegments = arrayMove(segments, activeIdx, overIdx);
    const newItems    = newSegments.flatMap(seg =>
      seg.type === 'item' ? [seg.item] : seg.items
    );

    const prev = items;
    setItems(newItems);
    try {
      const res  = await reorderItems(id, newItems.map(i => i.id));
      const json = await res.json();
      if (!json.success) { setItems(prev); showToast('Could not reorder'); }
    } catch {
      setItems(prev);
      showToast('Could not reorder');
    }
  }

  // ── Update item ───────────────────────────────────────────

  async function handleUpdate(itemId, fields) {
    const res  = await updateItem(id, itemId, fields);
    const json = await res.json();
    if (json.success) {
      setItems(prev => prev.map(i =>
        i.id === itemId ? { ...i, ...fields } : i,
      ));
    } else {
      showToast('Could not save changes');
    }
  }

  // ── Delete item ───────────────────────────────────────────

  async function handleDelete(itemId) {
    const res  = await deleteItem(id, itemId);
    const json = await res.json();
    if (json.success) {
      setItems(prev => prev.filter(i => i.id !== itemId));
    } else {
      showToast('Could not remove exercise');
    }
  }

  // ── Exercise added from picker ────────────────────────────

  function handleExerciseAdded(newItem) {
    setItems(prev => [...prev, newItem]);
    showToast(`${newItem.exercise_name} added`);
  }

  function handleExerciseRemoved(itemId) {
    setItems(prev => prev.filter(i => i.id !== itemId));
  }

  // ── Superset created from picker ──────────────────────────

  async function handleAddSuperset(exerciseIds, configs = {}, rest_secs = 60, rounds = 3) {
    // 1. Create the group with the chosen rest time
    const groupRes  = await createSupersetGroup(id, rest_secs);
    const groupJson = await groupRes.json();
    if (!groupJson.success) return;
    const group = groupJson.data;

    // 2. Add each exercise as an item (with per-exercise config) then assign to group.
    //    The chosen rounds is stored as each member's `sets` — the superset's
    //    SETS/ROUNDS control (here + Log-as-Done) reads that as the round count.
    const newItems = [];
    for (const exerciseId of exerciseIds) {
      const cfg = configs[exerciseId] ?? {};
      const defaults = {
        reps: cfg.reps,
        sets: rounds,
        ...(cfg.weight !== '' && cfg.weight != null ? { weight_kg: toKg(cfg.weight, weightUnit) } : {}),
      };
      const itemRes  = await addItem(id, exerciseId, defaults);
      const itemJson = await itemRes.json();
      if (!itemJson.success) continue;
      await updateItem(id, itemJson.data.id, { superset_group_id: group.id });
      newItems.push({ ...itemJson.data, superset_group_id: group.id });
    }

    setSupersetGroups(prev => [...prev, group]);
    setItems(prev => [...prev, ...newItems]);
    showToast(`Superset added — ${newItems.length} exercises`);
  }

  // ── Dissolve superset (items become regular exercises) ────

  async function handleDissolveSuperset(groupId) {
    const res  = await deleteSupersetGroup(id, groupId);
    const json = await res.json();
    if (!json.success) return;
    setSupersetGroups(prev => prev.filter(g => g.id !== groupId));
    setItems(prev => prev.map(i =>
      i.superset_group_id === groupId ? { ...i, superset_group_id: null } : i,
    ));
  }

  // ── Update superset rest time ─────────────────────────────

  async function handleUpdateSupersetRest(groupId, rest_secs) {
    const res  = await updateSupersetGroup(id, groupId, rest_secs);
    const json = await res.json();
    if (json.success) {
      setSupersetGroups(prev => prev.map(g =>
        g.id === groupId ? { ...g, rest_secs } : g,
      ));
    }
  }

  // ── Update sets for all items in a superset ───────────────

  async function handleUpdateSupersetSets(groupId, sets) {
    const groupItems = items.filter(i => i.superset_group_id === groupId);
    await Promise.all(groupItems.map(item => updateItem(id, item.id, { sets })));
    setItems(prev => prev.map(i =>
      i.superset_group_id === groupId ? { ...i, sets } : i,
    ));
  }

  // ── Render ────────────────────────────────────────────────

  // Compute segments once — used for both SortableContext IDs and rendering
  const renderGroupMap   = new Map(supersetGroups.map(g => [g.id, g]));
  const renderSegments   = buildSegments(items, renderGroupMap);
  const renderSegmentIds = renderSegments.map(seg =>
    seg.type === 'item' ? seg.item.id : `ss-${seg.groupId}`
  );

  return (
    <div className={styles.page}>

      {/* ── Back button ─────────────────────────────────────── */}
      <button className={styles.backBtn} onClick={() => navigate('/workouts')}>
        ← My Workouts
      </button>

      {loading && <Skeleton />}

      {error && !loading && (
        <p className={styles.errorMsg}>{error}</p>
      )}

      {!loading && !error && workout && (
        <>
          {/* ── Title ─────────────────────────────────────── */}
          <div className={styles.header}>
            <RenameInput
              name={workout.name}
              workoutId={id}
              onSave={handleRename}
            />
            <div className={styles.itemCountRow}>
              <p className={styles.itemCount}>
                {items.length} {items.length === 1 ? 'exercise' : 'exercises'}
              </p>
              <button className={styles.inlineAddBtn} onClick={() => setShowPicker(true)}>
                + add
              </button>
            </div>
          </div>

          {/* ── Start Workout ─────────────────────────────── */}
          {items.length > 0 && (
            <button
              className={styles.startWorkoutBtn}
              onClick={() => navigate('/workout/active', {
                state: { routine: { id: workout.id, name: workout.name, items } }
              })}
            >
              ▶ START WORKOUT
            </button>
          )}

          {/* ── Items list ────────────────────────────────── */}
          {items.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyTitle}>No exercises yet</p>
              <span className={styles.emptyHint}>
                Tap "Add Exercise" to build your routine
              </span>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={renderSegmentIds} strategy={verticalListSortingStrategy}>
                <div className={styles.itemList}>
                  {renderSegments.map(seg =>
                    seg.type === 'item' ? (
                      <SortableItemRow
                        key={seg.item.id}
                        item={seg.item}
                        onUpdate={handleUpdate}
                        onDelete={handleDelete}
                      />
                    ) : (
                      <SupersetGroup
                        key={`ss-${seg.groupId}`}
                        segment={seg}
                        onUpdate={handleUpdate}
                        onDelete={handleDelete}
                        onDissolve={handleDissolveSuperset}
                        onUpdateRest={handleUpdateSupersetRest}
                        onUpdateSets={handleUpdateSupersetSets}
                      />
                    )
                  )}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {/* ── Add Exercise button ───────────────────────── */}
          <button
            className={styles.addExerciseBtn}
            onClick={() => setShowPicker(true)}
          >
            + Add Exercise
          </button>
        </>
      )}

      {/* ── Exercise Picker ──────────────────────────────────── */}
      {showPicker && (
        <ExercisePicker
          workoutId={id}
          onAdd={handleExerciseAdded}
          onRemove={handleExerciseRemoved}
          onAddSuperset={handleAddSuperset}
          onClose={() => setShowPicker(false)}
        />
      )}

      {/* ── Toast ────────────────────────────────────────────── */}
      {toast && <div className={styles.toast}>{toast}</div>}

    </div>
  );
}
