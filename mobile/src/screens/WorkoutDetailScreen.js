// mobile/src/screens/WorkoutDetailScreen.js
// ─────────────────────────────────────────────────────────────
// The routine detail: client/src/pages/WorkoutDetailPage.jsx with the phone rules of its CSS
// module (max-width 600px). Drawn in the detail pane of the tab screen (AppShell), under the
// top bar and the tab bar, as the web draws it in AppLayout's #detail-pane.
//  - "← My Workouts", skeleton, "Workout not found" / "Could not load workout"
//  - inline rename (submit or leaving the field saves, Escape cancels, max 150)
//  - "N exercises", "+ add", "▶ START WORKOUT" (stub until step 05), empty state
//  - item rows with the web's summaries; tap the name for the inline editor
//  - superset blocks: Dissolve, SETS 1-20 for every member, REST 15-600 in 15 s steps
//  - long press (500 ms, fails past 8 px, dnd-kit's TouchSensor) drags a row, or a whole
//    superset block, to reorder; saved, and reverted with "Could not reorder" on failure.
//    react-native-reorderable-list, with auto-scroll in the top and bottom 20% (dnd-kit's
//    default threshold)
//  - "+ Add Exercise" / "+ add" open the full-screen ExercisePicker
//
// Fixed in RN only (KNOWN_BUGS.md #1, #3, #19-#25):
//  - #1  creating a superset with a weight works (the web throws: `weightUnit` is not defined
//        in the page) and the picker leaves "Adding…"
//  - #3  "START WORKOUT" hands over the superset groups with the items (rest times kept)
//  - a network error no longer leaves a control stuck: rename closes and keeps the old name,
//        Save shows "Could not save changes", remove shows "Could not remove exercise", the
//        superset controls keep their value
//  - "✓ Saved" only after a save that worked
//  - a superset member's Save keeps the block's current SETS (the web sends the sets the row
//        had when it mounted, undoing the SETS stepper for that member); the editor's Sets and
//        Rest follow outside changes (after Dissolve they show the real values)
//  - the SETS stepper changes the members only when the server saved it
// Row state (editor open, typed values) lives in the page, keyed by item id: the reorder list
// remounts the moved rows, and on the web a reorder keeps every row's state.
// ─────────────────────────────────────────────────────────────
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  interpolateColor, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import ReorderableList, { reorderItems as moveInArray, useIsActive, useReorderableDrag } from 'react-native-reorderable-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardEvents } from 'react-native-keyboard-controller';
import { Info, X } from 'lucide-react-native';
import ExerciseDetailSheet from '../components/ExerciseDetailSheet';
import ExercisePicker from '../components/ExercisePicker';
import PressableScale from '../components/PressableScale';
import Toast from '../components/Toast';
import { RepModeToggle } from '../components/ConfigInputs';
import * as routinesApi from '../api/routines';
import { GRIP_LABELS } from '../data/grips';
import { useAuth } from '../hooks/useAuth';
import { useShimmer } from '../hooks/useShimmer';
import { useTabs } from '../hooks/useTabs';
import { useToast } from '../hooks/useToast';
import { displayWeight, toKg } from '../lib/units';
import { tracked } from '../lib/routineDetail';
import { stub } from '../lib/stub';
import { colors, easings, em, fonts, layout, lh, radii, spacing, textReset } from '../theme';

// Every write is tracked, so My Workouts reloads once more when the last one lands (#33)
const { fetchRoutine } = routinesApi;
const addItem             = tracked(routinesApi.addItem);
const createSupersetGroup = tracked(routinesApi.createSupersetGroup);
const deleteItem          = tracked(routinesApi.deleteItem);
const deleteSupersetGroup = tracked(routinesApi.deleteSupersetGroup);
const reorderItems        = tracked(routinesApi.reorderItems);
const updateItem          = tracked(routinesApi.updateItem);
const updateRoutine       = tracked(routinesApi.updateRoutine);
const updateSupersetGroup = tracked(routinesApi.updateSupersetGroup);

// A numeric keyboard may offer "," as the decimal mark: read it as "." (#35, RN only)
const decimalText = t => t.replace(/,/g, '.');

const TOAST_MS      = 2200;
const LONG_PRESS_MS = 500;
const TOLERANCE_PX  = 8;
const MINUS = '−';
const DASH  = '—';

// ─────────────────────────────────────────────────────────────
// Row state kept by the page (see the header)
// ─────────────────────────────────────────────────────────────

const RowStateContext = createContext(null);

function useRowState(itemId, key, init) {
  const store = useContext(RowStateContext);
  const [value, setValue] = useState(() => {
    const saved = store.get(itemId);
    if (saved && key in saved) return saved[key];
    return typeof init === 'function' ? init() : init;
  });
  const set = useCallback(next => {
    setValue(prev => {
      const v = typeof next === 'function' ? next(prev) : next;
      store.set(itemId, { ...store.get(itemId), [key]: v });
      return v;
    });
  }, [store, itemId, key]);
  return [value, set];
}

// The keyboard closed. React Native's own keyboardDidHide does not arrive while
// keyboard-controller's provider runs (seen on the phone); its KeyboardEvents does. Both are
// subscribed, so it works either way (the handlers are safe to run twice).
function onKeyboardHidden(handler) {
  return [
    Keyboard.addListener('keyboardDidHide', handler),
    KeyboardEvents.addListener('keyboardDidHide', handler),
  ];
}

// ─────────────────────────────────────────────────────────────
// Skeleton
// ─────────────────────────────────────────────────────────────

function Skeleton() {
  const line  = useShimmer(0);
  const short = useShimmer(200);
  return (
    <>
      <Animated.View style={[styles.skeletonTitle, line]} />
      {[0, 1, 2].map(i => (
        <View key={i} style={styles.skeletonCard}>
          <Animated.View style={[styles.skeletonLine, line]} />
          <Animated.View style={[styles.skeletonLine, styles.skeletonLineShort, short]} />
        </View>
      ))}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// RenameInput: inline title edit
// ─────────────────────────────────────────────────────────────

function RenameInput({ name, workoutId, onSave }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue]     = useState(name);
  // Submit is followed by a blur; both commit on the web too, but only one request is sent here.
  const committing = useRef(false);
  const inputRef = useRef(null);

  // Closing the keyboard (Android back) leaves a TextInput focused, and a later tap on plain
  // content does not blur it, so the name would stay in edit mode and be lost when the page
  // closes. Leaving the keyboard blurs the field, which saves it (Chrome blurs on that tap).
  useEffect(() => {
    if (!editing) return undefined;
    const blur = () => inputRef.current?.blur();
    const subs = onKeyboardHidden(blur);
    return () => subs.forEach(sub => sub.remove());
  }, [editing]);

  async function commit() {
    if (committing.current) return;
    const trimmed = value.trim();
    if (!trimmed || trimmed === name) { setValue(name); setEditing(false); return; }
    committing.current = true;
    let ok = false;
    try {
      const res  = await updateRoutine(workoutId, { name: trimmed });
      const json = await res.json();
      ok = !!json.success;
    } catch {
      ok = false;   // network error: same as a failure (RN only; the web stays in edit mode)
    }
    if (ok) onSave(trimmed);
    else setValue(name);
    setEditing(false);
    committing.current = false;
  }

  // Leaving the page while the field is open (the back button or a tab, with the keyboard up)
  // unmounts it before any blur, so the typed name is saved here (#36, RN only).
  const latest = useRef(null);
  latest.current = { editing, value, name };
  useEffect(() => () => {
    const { editing: open, value: typed, name: saved } = latest.current;
    if (!open || committing.current) return;
    committing.current = true;   // a blur that still arrives must not send it twice
    const trimmed = typed.trim();
    if (trimmed && trimmed !== saved) updateRoutine(workoutId, { name: trimmed }).catch(() => {});
  }, [workoutId]);

  if (editing) {
    return (
      <TextInput
        ref={inputRef}
        style={styles.renameInput}
        value={value}
        onChangeText={setValue}
        onBlur={commit}
        onSubmitEditing={commit}
        onKeyPress={e => { if (e.nativeEvent.key === 'Escape') { setValue(name); setEditing(false); } }}
        autoFocus
        maxLength={150}
        selectionColor={colors.accent}
        returnKeyType="done"
        accessibilityLabel="Workout name"
      />
    );
  }

  return (
    <Pressable
      style={styles.titleRow}
      onPress={() => setEditing(true)}
      accessibilityRole="button"
      accessibilityHint="Rename"
    >
      {/* One line, truncated with an ellipsis (Ben, 2026-11-30; the web's h1 wraps) */}
      <Text style={styles.workoutTitle} numberOfLines={1} ellipsizeMode="tail" accessibilityRole="header">{name}</Text>
      {/* ✎ is drawn only on hover on the web: it keeps its space, invisible */}
      <Text style={styles.editHint}>{'✎'}</Text>
      {/* ::after: a 48 x 3 lime bar, a flex item after the title, 10 px lower */}
      <View style={styles.titleBar} />
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// buildSegments: groups sorted items into regular / superset blocks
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

const segmentKey = seg => (seg.type === 'item' ? String(seg.item.id) : `ss-${seg.groupId}`);

// ─────────────────────────────────────────────────────────────
// Long press to drag (one per list cell: a row or a whole superset block)
// ─────────────────────────────────────────────────────────────

function DragCell({ listPan, children }) {
  const drag = useReorderableDrag();
  const longPress = useMemo(() => Gesture.LongPress()
    .minDuration(LONG_PRESS_MS)
    .maxDistance(TOLERANCE_PX)
    .runOnJS(true)
    .simultaneousWithExternalGesture(listPan)
    .onStart(() => drag()),
  [drag, listPan]);
  return (
    <GestureDetector gesture={longPress}>
      <View collapsable={false}>{children}</View>
    </GestureDetector>
  );
}

// ─────────────────────────────────────────────────────────────
// SupersetStepper: the block's orange SETS / REST control (no disabled ends, clamps)
// ─────────────────────────────────────────────────────────────

function SupersetStepper({ text, wide, onMinus, onPlus, label }) {
  const btn = (glyph, onPress, a11y) => (
    <Pressable
      style={({ pressed }) => [styles.ssStepBtn, pressed && styles.ssStepBtnPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${a11y} ${label}`}
    >
      <Text style={styles.ssStepBtnText}>{glyph}</Text>
    </Pressable>
  );
  return (
    <View style={styles.ssStepper}>
      {btn(MINUS, onMinus, 'Decrease')}
      <Text style={[styles.ssStepVal, wide && styles.ssStepValWide]}>{text}</Text>
      {btn('+', onPlus, 'Increase')}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// SupersetGroup: wrapper block for grouped exercises
// ─────────────────────────────────────────────────────────────

function SupersetGroup({ segment, onUpdate, onDelete, onDissolve, onUpdateRest, onUpdateSets, onDetails, onFocusInput }) {
  const { group, items } = segment;
  const sets     = items[0]?.sets ?? 3;
  const restSecs = group.rest_secs ?? 60;
  const dragging = useIsActive();

  return (
    <View style={[styles.supersetBlock, dragging && styles.supersetBlockDragging]}>
      {/* Header */}
      <View style={styles.supersetHeader}>
        <View style={styles.supersetHeaderTop}>
          <Text style={styles.supersetLabel}>SUPERSET</Text>
          <Pressable style={styles.supersetDissolveBtn} onPress={() => onDissolve(group.id)} accessibilityRole="button">
            <Text style={styles.supersetDissolveText}>DISSOLVE</Text>
          </Pressable>
        </View>
        <View style={styles.supersetHeaderControls}>
          <View style={styles.supersetControlGroup}>
            <Text style={styles.supersetControlLabel}>SETS</Text>
            <SupersetStepper
              text={String(sets)}
              label="sets"
              onMinus={() => onUpdateSets(group.id, Math.max(1, sets - 1))}
              onPlus={() => onUpdateSets(group.id, Math.min(20, sets + 1))}
            />
          </View>
          <View style={styles.supersetControlGroup}>
            <Text style={styles.supersetControlLabel}>REST</Text>
            <SupersetStepper
              text={`${restSecs}s`}
              wide
              label="rest"
              onMinus={() => onUpdateRest(group.id, Math.max(15, restSecs - 15))}
              onPlus={() => onUpdateRest(group.id, Math.min(600, restSecs + 15))}
            />
          </View>
        </View>
      </View>

      {/* Items */}
      {items.map((item, idx) => (
        <ItemRow
          key={item.id}
          item={item}
          inSuperset
          last={idx === items.length - 1}
          orderNum={idx + 1}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onDetails={onDetails}
          onFocusInput={onFocusInput}
        />
      ))}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// ItemRow: one exercise (a list cell, or a member of a superset block)
// ─────────────────────────────────────────────────────────────

function EditorField({ label, children, full }) {
  return (
    <View style={[styles.editorLabel, full && styles.editorLabelFull]}>
      {typeof label === 'string' ? <Text style={styles.editorLabelText}>{label}</Text> : label}
      {children}
    </View>
  );
}

function EditorInput({ value, onChangeText, numeric, placeholder, maxLength, full }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      style={[styles.editorInput, full && styles.editorInputFull, focused && styles.editorInputFocused]}
      value={value}
      onChangeText={onChangeText}
      keyboardType={numeric ? 'numeric' : 'default'}
      placeholder={placeholder}
      placeholderTextColor={colors.uaPlaceholder}
      maxLength={maxLength}
      selectionColor={colors.accent}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    />
  );
}

function ItemRow({ item, onUpdate, onDelete, onDetails, inSuperset = false, last = false, orderNum }) {
  const { user }   = useAuth();
  const weightUnit = user?.weight_unit ?? 'kg';
  const dragging   = useIsActive() && !inSuperset;

  const [expanded, setExpanded] = useRowState(item.id, 'expanded', false);
  const [sets,     setSets]     = useRowState(item.id, 'sets',    () => String(item.sets));
  const [reps,     setReps]     = useRowState(item.id, 'reps',    () => String(item.reps));
  const [rir,      setRir]      = useRowState(item.id, 'rir',     () => (item.rir != null ? item.rir : 2));
  const [repMode,  setRepMode]  = useRowState(item.id, 'repMode', () => (item.rir != null ? 'rir' : 'reps'));
  const [weight,   setWeight]   = useRowState(item.id, 'weight',  () => (item.weight_kg != null ? String(displayWeight(item.weight_kg, weightUnit)) : ''));
  const [rest,     setRest]     = useRowState(item.id, 'rest',    () => String(item.rest_secs));
  const [notes,    setNotes]    = useRowState(item.id, 'notes',   () => item.notes ?? '');
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);

  // Sets and Rest follow outside changes (#23, RN only). Those only reach a superset member
  // (the block's SETS stepper), and its hidden fields then hold the right value after
  // Dissolve. A regular row's own Save also changes item.sets, but keeps what was typed, as
  // on the web, and a remount (after a reorder) keeps the typed values (#30).
  const prevSets = useRef(item.sets);
  const prevRest = useRef(item.rest_secs);
  useEffect(() => {
    if (prevSets.current === item.sets) return;
    prevSets.current = item.sets;
    if (inSuperset) setSets(String(item.sets));
  }, [item.sets]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (prevRest.current === item.rest_secs) return;
    prevRest.current = item.rest_secs;
    if (inSuperset) setRest(String(item.rest_secs));
  }, [item.rest_secs]); // eslint-disable-line react-hooks/exhaustive-deps

  const savedTimer = useRef(null);
  useEffect(() => () => clearTimeout(savedTimer.current), []);

  async function handleSave() {
    setSaving(true);
    const ok = await onUpdate(item.id, {
      // A superset member keeps the block's sets and rest (RN only, see the header)
      sets:      inSuperset ? item.sets      : (Number(sets) || 3),
      reps:      Number(reps) || 10,
      rir:       repMode === 'rir' ? rir : null,
      weight_kg: weight ? toKg(weight, weightUnit) : null,
      rest_secs: inSuperset ? item.rest_secs : (Number(rest) || 60),
      notes:     notes.trim() || null,
    });
    setSaving(false);
    if (!ok) return;
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 800);
  }

  // Left border: lime while the editor is open, 150 ms ease
  const open = useSharedValue(expanded ? 1 : 0);
  useEffect(() => {
    open.value = withTiming(expanded ? 1 : 0, { duration: 150, easing: easings.ease });
  }, [expanded, open]);
  const borderStyle = useAnimatedStyle(() => ({
    borderLeftColor: interpolateColor(open.value, [0, 1], ['rgba(232, 255, 71, 0)', colors.accent]),
  }));

  const summary =
    (item.rir != null
      ? `${item.sets} sets · RIR ${item.rir}`
      : item.rep_type === 'duration'
        ? `${item.sets}×${item.reps}s`
        : `${item.sets}×${item.reps}`)
    + (item.weight_kg != null ? ` · ${displayWeight(item.weight_kg, weightUnit)} ${weightUnit}` : '')
    + (!inSuperset ? ` · ${item.rest_secs}s rest` : '');

  const gripText = item.grips?.length > 0
    ? `grip: ${GRIP_LABELS[item.grip ?? 'pronation'] ?? (item.grip ?? 'PRO')}`
    : null;

  // Editor grid: two columns (<= 480px), in the web's order
  const cells = [];
  if (!inSuperset) {
    cells.push(
      <EditorField key="sets" label="SETS">
        <EditorInput value={sets} onChangeText={setSets} numeric />
      </EditorField>,
    );
  }
  if (item.rep_type === 'duration') {
    cells.push(
      <EditorField key="reps" label="DURATION (S)">
        <EditorInput value={reps} onChangeText={setReps} numeric />
      </EditorField>,
    );
  } else {
    cells.push(
      <EditorField key="reps" label={<RepModeToggle mode={repMode} onChange={setRepMode} size={10} />}>
        {repMode === 'reps'
          ? <EditorInput value={reps} onChangeText={setReps} numeric />
          // A lone "." or "-" is NaN: 0, as the web's number input gives '' (#29, RN only)
          : <EditorInput value={String(rir)} onChangeText={t => { const n = Number(t); setRir(Number.isFinite(n) ? n : 0); }} numeric />}
      </EditorField>,
    );
  }
  cells.push(
    <EditorField key="weight" label={`WEIGHT (${weightUnit.toUpperCase()})`}>
      <EditorInput value={weight} onChangeText={t => setWeight(decimalText(t))} numeric placeholder={DASH} />
    </EditorField>,
  );
  if (!inSuperset) {
    cells.push(
      <EditorField key="rest" label="REST (S)">
        <EditorInput value={rest} onChangeText={setRest} numeric />
      </EditorField>,
    );
  }
  const gridRows = [];
  for (let i = 0; i < cells.length; i += 2) gridRows.push(cells.slice(i, i + 2));

  return (
    <Animated.View
      style={[
        inSuperset ? styles.itemRowInSuperset : styles.itemRow,
        inSuperset && last && styles.itemRowInSupersetLast,
        !inSuperset && borderStyle,
        dragging && styles.itemRowDragging,
      ]}
    >
      {inSuperset && orderNum != null ? (
        <View style={styles.ssOrderBadge}><Text style={styles.ssOrderText}>{orderNum}</Text></View>
      ) : null}
      <View style={[styles.itemBody, inSuperset && styles.itemBodyInSuperset]}>
        {/* ── Collapsed header ── */}
        <View style={styles.itemHeader}>
          <Pressable style={styles.itemInfo} onPress={() => setExpanded(e => !e)} accessibilityRole="button" accessibilityState={{ expanded }}>
            <Text style={styles.itemName} numberOfLines={1}>{item.exercise_name}</Text>
            {gripText ? <Text style={styles.itemGrip}>{gripText.toUpperCase()}</Text> : null}
            <Text style={styles.itemMeta}>{summary.toUpperCase()}</Text>
          </Pressable>

          <View style={styles.rowActions}>
            <Pressable
              style={({ pressed }) => [styles.roundBtn, pressed && styles.infoBtnPressed]}
              onPress={() => onDetails(item)}
              accessibilityRole="button"
              accessibilityLabel="Exercise details"
            >
              {({ pressed }) => <Info size={15} strokeWidth={2} color={pressed ? colors.accent : colors.textMuted} />}
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.roundBtn, pressed && styles.deleteBtnPressed]}
              onPress={() => onDelete(item.id)}
              accessibilityRole="button"
              accessibilityLabel="Remove exercise"
            >
              {({ pressed }) => <X size={15} strokeWidth={2.5} color={pressed ? colors.danger : colors.textMuted} />}
            </Pressable>
          </View>
        </View>

        {/* ── Expanded editor ── */}
        {expanded ? (
          <ItemEditor>
            <View style={styles.editorGrid}>
              {gridRows.map((row, i) => (
                <View key={i} style={styles.editorGridRow}>
                  {row}
                  {row.length === 1 ? <View style={styles.editorLabel} /> : null}
                </View>
              ))}
            </View>
            <EditorField label="NOTES" full>
              <EditorInput
                value={notes}
                onChangeText={setNotes}
                placeholder={'e.g. "pause at bottom"'}
                maxLength={200}
                full
              />
            </EditorField>
            <SaveButton saving={saving} saved={saved} onPress={handleSave} />
          </ItemEditor>
        ) : null}
      </View>
    </Animated.View>
  );
}

// .itemEditor: fades up over 160 ms ease when it opens
function ItemEditor({ children }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration: 160, easing: easings.ease });
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 18 }],
  }));
  return <Animated.View style={[styles.itemEditor, style]}>{children}</Animated.View>;
}

// .saveBtn / .saveBtnDone: lime, then green "✓ Saved" (background over 150 ms)
function SaveButton({ saving, saved, onPress }) {
  const done = useSharedValue(saved ? 1 : 0);
  useEffect(() => {
    done.value = withTiming(saved ? 1 : 0, { duration: 150, easing: easings.ease });
  }, [saved, done]);
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.value, [0, 1], [colors.accent, colors.success]),
  }));
  return (
    <Pressable onPress={onPress} disabled={saving} accessibilityRole="button" accessibilityState={{ disabled: saving }}>
      <Animated.View style={[styles.saveBtn, boxStyle, saving && styles.saveBtnDisabled]}>
        <Text style={[styles.saveText, saved && styles.saveTextDone]}>
          {saved ? '✓ Saved' : saving ? 'Saving…' : 'Save'}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Keyboard: the web's WebView shrinks above the keyboard and Chrome scrolls the focused field
// into view. Here the list gets the keyboard's height as extra bottom space and scrolls the
// focused field to 16 dp above the keyboard.
// ─────────────────────────────────────────────────────────────

function useKeyboardSpace(listRef, scrollY) {
  const [space, setSpace] = useState(0);
  useEffect(() => {
    let timer = null;
    const show = Keyboard.addListener('keyboardDidShow', e => {
      const top = e.endCoordinates.screenY;
      setSpace(e.endCoordinates.height);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput?.();
        input?.measureInWindow?.((_x, y, _w, h) => {
          const overlap = y + h + 16 - top;
          if (overlap > 0) listRef.current?.scrollToOffset?.({ offset: scrollY.value + overlap, animated: true });
        });
      }, 50);
    });
    const hide = onKeyboardHidden(() => setSpace(0));
    return () => { clearTimeout(timer); show.remove(); hide.forEach(sub => sub.remove()); };   // #37
  }, [listRef, scrollY]);
  return space;
}

// ─────────────────────────────────────────────────────────────
// WorkoutDetailScreen
// ─────────────────────────────────────────────────────────────

export default function WorkoutDetailScreen({ id, onBack }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { blurTarget } = useTabs();
  const weightUnit = user?.weight_unit ?? 'kg';   // KNOWN_BUGS #1: missing on the web page

  const [workout,        setWorkout]        = useState(null);
  const [items,          setItems]          = useState([]);
  const [supersetGroups, setSupersetGroups] = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(null);
  const [showPicker,     setShowPicker]     = useState(false);
  const [detailEx,       setDetailEx]       = useState(null);
  const [toast, showToast] = useToast(TOAST_MS);

  const rowState = useRef(new Map()).current;
  const listRef  = useRef(null);
  const scrollY  = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({ onScroll: e => { scrollY.value = e.contentOffset.y; } });
  const listPan  = useMemo(() => Gesture.Pan(), []);
  const keyboardSpace = useKeyboardSpace(listRef, scrollY);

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

  // ── Rename ────────────────────────────────────────────────

  function handleRename(newName) {
    setWorkout(w => ({ ...w, name: newName }));
  }

  // ── Reorder: works on segments, so a superset moves as one unit ──

  async function handleReorder({ from, to }) {
    if (from === to) return;
    const groupMap = new Map(supersetGroups.map(g => [g.id, g]));
    const segments = buildSegments(items, groupMap);
    const newSegments = moveInArray(segments, from, to);
    const newItems = newSegments.flatMap(seg => (seg.type === 'item' ? [seg.item] : seg.items));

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

  // ── Update item (true when saved) ─────────────────────────

  async function handleUpdate(itemId, fields) {
    try {
      const res  = await updateItem(id, itemId, fields);
      const json = await res.json();
      if (json.success) {
        setItems(prev => prev.map(i => (i.id === itemId ? { ...i, ...fields } : i)));
        return true;
      }
    } catch {
      // network error: same message (RN only)
    }
    showToast('Could not save changes');
    return false;
  }

  // ── Delete item ───────────────────────────────────────────

  async function handleDelete(itemId) {
    try {
      const res  = await deleteItem(id, itemId);
      const json = await res.json();
      if (json.success) {
        setItems(prev => prev.filter(i => i.id !== itemId));
        rowState.delete(itemId);
        return;
      }
    } catch {
      // network error: same message (RN only)
    }
    showToast('Could not remove exercise');
  }

  // ── Exercise added from the picker ────────────────────────

  function handleExerciseAdded(newItem) {
    setItems(prev => [...prev, newItem]);
    showToast(`${newItem.exercise_name} added`);
  }

  function handleExerciseRemoved(itemId) {
    setItems(prev => prev.filter(i => i.id !== itemId));
    rowState.delete(itemId);
  }

  // ── Superset created from the picker ──────────────────────

  // Resolves to true when the superset was saved with at least two members (#31, RN only;
  // the web reports every attempt as saved). Otherwise "Could not save changes", and any
  // member that was added stays on the routine as a regular exercise.
  async function handleAddSuperset(exerciseIds, configs = {}, rest_secs = 60, rounds = 3, exercises = []) {
    // 1. Create the group with the chosen rest time
    let group;
    try {
      const groupRes  = await createSupersetGroup(id, rest_secs);
      const groupJson = await groupRes.json();
      if (!groupJson.success) { showToast('Could not save changes'); return false; }
      group = groupJson.data;
    } catch {
      showToast('Could not save changes');
      return false;
    }

    // 2. Add each exercise as an item (with its config), then assign it to the group.
    //    The chosen rounds is stored as each member's `sets`: the block's SETS control (here
    //    and in Log as Done) reads it as the round count.
    const newItems = [];
    for (const exerciseId of exerciseIds) {
      const cfg = configs[exerciseId] ?? {};
      const defaults = {
        reps: cfg.reps,
        sets: rounds,
        ...(cfg.weight !== '' && cfg.weight != null ? { weight_kg: toKg(cfg.weight, weightUnit) } : {}),
      };
      const grips = exercises.find(e => e.id === exerciseId)?.grips ?? null;
      let itemJson;
      try {
        const itemRes = await addItem(id, exerciseId, defaults);
        itemJson = await itemRes.json();
      } catch {
        break;   // network gone: keep what was added (RN only)
      }
      if (!itemJson.success) continue;
      // The grouping answer is checked (#32, RN only; the web ignores it)
      let grouped = false;
      let offline = false;
      try {
        const res  = await updateItem(id, itemJson.data.id, { superset_group_id: group.id });
        const json = await res.json();
        grouped = !!json.success;
      } catch {
        offline = true;
      }
      newItems.push(grouped
        ? { ...itemJson.data, grips, superset_group_id: group.id }
        : { ...itemJson.data, grips });   // added, but not grouped
      if (offline) break;
    }

    const members = newItems.filter(i => i.superset_group_id === group.id);
    if (members.length < 2) {
      // Not a superset: drop the group (best effort; its members revert to regular items)
      try { await deleteSupersetGroup(id, group.id); } catch { /* left empty or with one member */ }
      setItems(prev => [...prev, ...newItems.map(i => ({ ...i, superset_group_id: null }))]);
      showToast('Could not save changes');
      return false;
    }

    setSupersetGroups(prev => [...prev, group]);
    setItems(prev => [...prev, ...newItems]);
    showToast(`Superset added ${DASH} ${members.length} exercises`);
    return true;
  }

  // ── Dissolve superset (members become regular exercises) ──

  async function handleDissolveSuperset(groupId) {
    try {
      const res  = await deleteSupersetGroup(id, groupId);
      const json = await res.json();
      if (!json.success) return;
    } catch {
      return;
    }
    setSupersetGroups(prev => prev.filter(g => g.id !== groupId));
    setItems(prev => prev.map(i => (i.superset_group_id === groupId ? { ...i, superset_group_id: null } : i)));
  }

  // ── Superset rest time ────────────────────────────────────

  async function handleUpdateSupersetRest(groupId, rest_secs) {
    try {
      const res  = await updateSupersetGroup(id, groupId, rest_secs);
      const json = await res.json();
      if (json.success) {
        setSupersetGroups(prev => prev.map(g => (g.id === groupId ? { ...g, rest_secs } : g)));
      }
    } catch {
      // keep the shown value (RN only)
    }
  }

  // ── Sets for every member of a superset ───────────────────

  async function handleUpdateSupersetSets(groupId, sets) {
    // Each member shows its own answer: the ones the server saved take the new rounds, and any
    // failure shows "Could not save changes" (#24, #34; RN only)
    const groupItems = items.filter(i => i.superset_group_id === groupId);
    const results = await Promise.all(groupItems.map(item =>
      updateItem(id, item.id, { sets })
        .then(r => r.json())
        .then(j => !!j.success, () => false)));
    const savedIds = new Set(groupItems.filter((_, idx) => results[idx]).map(i => i.id));
    if (savedIds.size > 0) setItems(prev => prev.map(i => (savedIds.has(i.id) ? { ...i, sets } : i)));
    if (savedIds.size < groupItems.length) showToast('Could not save changes');
  }

  // ── Start workout (step 05) ───────────────────────────────

  function handleStart() {
    // KNOWN_BUGS #3, fixed in RN only: the superset groups travel with the items.
    const routine = { id: workout.id, name: workout.name, items, superset_groups: supersetGroups };
    stub(`Routine detail START WORKOUT (${routine.items.length} items, ${routine.superset_groups.length} supersets) -> active workout`, 'step 05');
  }

  // ── Render ────────────────────────────────────────────────

  const segments = buildSegments(items, new Map(supersetGroups.map(g => [g.id, g])));

  const padTop    = layout.navbarHeight + insets.top + spacing.lg;
  const padBottom = layout.tabBarHeight + insets.bottom + spacing.lg;

  const backButton = (
    <Pressable style={styles.backBtn} onPress={onBack} accessibilityRole="button">
      <Text style={styles.backText}>{'←'} MY WORKOUTS</Text>
    </Pressable>
  );

  const ready = !loading && !error && workout;

  const header = ready ? (
    <View>
      {backButton}
      <View style={styles.header}>
        <RenameInput name={workout.name} workoutId={id} onSave={handleRename} />
        <View style={styles.itemCountRow}>
          <Text style={styles.itemCount}>
            {items.length} {items.length === 1 ? 'EXERCISE' : 'EXERCISES'}
          </Text>
          <Pressable style={styles.inlineAddBtn} onPress={() => setShowPicker(true)} accessibilityRole="button">
            <Text style={styles.inlineAddText}>+ add</Text>
          </Pressable>
        </View>
      </View>

      {items.length > 0 ? (
        <PressableScale
          scale={0.98}
          opacity={0.9}
          style={styles.startWorkoutBtn}
          onPress={handleStart}
          accessibilityRole="button"
        >
          <Text style={styles.startWorkoutText}>{'▶'} START WORKOUT</Text>
        </PressableScale>
      ) : null}
    </View>
  ) : null;

  const footer = (
    <Pressable
      style={[styles.addExerciseBtn, items.length === 0 ? styles.addAfterEmpty : styles.addAfterList]}
      onPress={() => setShowPicker(true)}
      accessibilityRole="button"
    >
      <Text style={styles.addExerciseText}>+ Add Exercise</Text>
    </Pressable>
  );

  const empty = (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>No exercises yet</Text>
      <Text style={styles.emptyHint}>Tap "Add Exercise" to build your routine</Text>
    </View>
  );

  const renderSegment = ({ item: seg, index }) => (
    <View style={index < segments.length - 1 ? styles.cellGap : null}>
      <DragCell listPan={listPan}>
        {seg.type === 'item' ? (
          <ItemRow
            item={seg.item}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onDetails={setDetailEx}
          />
        ) : (
          <SupersetGroup
            segment={seg}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onDissolve={handleDissolveSuperset}
            onUpdateRest={handleUpdateSupersetRest}
            onUpdateSets={handleUpdateSupersetSets}
            onDetails={setDetailEx}
          />
        )}
      </DragCell>
    </View>
  );

  return (
    <RowStateContext.Provider value={rowState}>
      <View style={styles.page}>
        {ready ? (
          <ReorderableList
            ref={listRef}
            data={segments}
            keyExtractor={segmentKey}
            renderItem={renderSegment}
            onReorder={handleReorder}
            panGesture={listPan}
            onScroll={onScroll}
            autoscrollThreshold={0.2}
            animationDuration={250}
            shouldUpdateActiveItem
            cellAnimations={{ opacity: 1, transform: [] }}
            ListHeaderComponent={header}
            ListEmptyComponent={empty}
            ListFooterComponent={footer}
            contentContainerStyle={[styles.content, { paddingTop: padTop, paddingBottom: padBottom + keyboardSpace }]}
            keyboardShouldPersistTaps="handled"
            overScrollMode="never"
          />
        ) : (
          <ScrollView contentContainerStyle={[styles.content, { paddingTop: padTop, paddingBottom: padBottom }]}>
            {backButton}
            {loading ? <Skeleton /> : null}
            {error && !loading ? <Text style={styles.errorMsg}>{error}</Text> : null}
          </ScrollView>
        )}

        {/* ── Exercise picker (full screen) ── */}
        {showPicker ? (
          <ExercisePicker
            workoutId={id}
            onAdd={handleExerciseAdded}
            onRemove={handleExerciseRemoved}
            onAddSuperset={handleAddSuperset}
            onClose={() => setShowPicker(false)}
          />
        ) : null}

        {detailEx ? (
          <ExerciseDetailSheet exercise={detailEx} onClose={() => setDetailEx(null)} blurTarget={blurTarget} />
        ) : null}

        {/* ── Toast (above the picker, as on the web) ── */}
        {toast ? <Toast message={toast} bottom={layout.tabBarHeight + insets.bottom + 12} /> : null}
      </View>
    </RowStateContext.Provider>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles (WorkoutDetailPage.module.css, phone rules)
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: spacing.md,
  },

  // ── Back button ──
  backBtn: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingVertical: 8,
    justifyContent: 'center',
    marginBottom: 24,
  },
  backText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: em(0.06, 13),
    color: colors.textMuted,
  },

  // ── Header ──
  header: {
    marginBottom: 28,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 10,
  },
  // <h1>: Bebas 30, line-height 0.95, 0.03em. No fontWeight: Bebas Neue has one weight, and a
  // bold request makes Android synthesize it and measure the text too narrow, so the last word
  // wrapped into a clipped second line ("QA 04 X" showed "QA 04"; KNOWN_BUGS #38, RN only)
  workoutTitle: {
    ...textReset,
    flexShrink: 1,
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 28.5,
    letterSpacing: em(0.03, 30),
    color: colors.text,
  },
  editHint: {
    ...textReset,
    fontSize: 16,
    color: colors.textMuted,
    opacity: 0,
  },
  titleBar: {
    width: 48,
    height: 3,
    backgroundColor: colors.accent,
    marginTop: 10,
    borderRadius: 2,
  },
  renameInput: {
    ...textReset,
    width: '100%',
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 28.5,
    letterSpacing: em(0.03, 30),
    color: colors.text,
    borderBottomWidth: 2,
    borderBottomColor: colors.accent,
    paddingTop: 0,
    paddingBottom: 4,
    paddingHorizontal: 0,
  },
  itemCountRow: {
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 14,
  },
  itemCount: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '500',
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: em(0.06, 13),
    color: colors.textMuted,
  },
  inlineAddBtn: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 100,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  inlineAddText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11.52,
    lineHeight: 15,
    letterSpacing: em(0.06, 11.52),
    color: colors.textMuted,
  },

  // ── Start Workout ──
  startWorkoutBtn: {
    height: 54,
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  startWorkoutText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: em(0.1, 18),
    color: colors.onAccent,
  },

  // ── List cells ──
  cellGap: {
    paddingBottom: 8,
  },

  // ── Item row ──
  itemRow: {
    backgroundColor: colors.surface,
    borderLeftWidth: 3,
    borderTopWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderTopColor: colors.border,
    borderRightColor: colors.border,
    borderBottomColor: colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  itemRowDragging: {
    opacity: 0.4,
    borderLeftColor: colors.accent,
    boxShadow: colors.dragShadow,
  },
  itemRowInSuperset: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.supersetMemberLine,
  },
  itemRowInSupersetLast: {
    borderBottomWidth: 0,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    paddingRight: 10,
    paddingBottom: 12,
    paddingLeft: 14,
    gap: spacing.sm,
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 4,
  },
  itemName: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: em(0.02, 15),
    color: colors.text,
  },
  itemGrip: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    lineHeight: lh(11),
    letterSpacing: em(0.06, 11),
    color: colors.textMuted,
    marginTop: 3,
  },
  itemMeta: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    lineHeight: lh(11),
    letterSpacing: em(0.06, 11),
    color: colors.textMuted,
    marginTop: 2,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 4,
  },
  roundBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBtnPressed: {
    borderColor: colors.accent,
    backgroundColor: colors.accentPress,
  },
  deleteBtnPressed: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerPress,
  },

  // ── Superset member pieces ──
  ssOrderBadge: {
    width: 22,
    height: 22,
    borderRadius: 4,
    backgroundColor: colors.supersetTint,
    borderWidth: 1,
    borderColor: colors.supersetBadgeLine,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 21,
    marginLeft: 14,
  },
  ssOrderText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 13,
    lineHeight: 13,
    color: colors.superset,
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
  },
  itemBodyInSuperset: {
    borderLeftWidth: 1,
    borderLeftColor: colors.supersetSoftLine,
    marginLeft: 12,
  },

  // ── Inline editor ──
  itemEditor: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 16,
    backgroundColor: colors.surface2,
  },
  editorGrid: {
    gap: 7,
  },
  editorGridRow: {
    flexDirection: 'row',
    gap: 7,
  },
  editorLabel: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  editorLabelFull: {
    flex: 0,
    marginTop: 8,
  },
  editorLabelText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: em(0.1, 10),
    color: colors.textMuted,
  },
  editorInput: {
    ...textReset,
    height: 44,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 13,
    paddingHorizontal: 4,
    paddingVertical: 0,
  },
  editorInputFull: {
    width: '100%',
  },
  editorInputFocused: {
    borderColor: colors.accent,
  },
  saveBtn: {
    height: 44,
    marginTop: 14,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: em(0.1, 16),
    color: colors.onAccent,
  },
  saveTextDone: {
    color: colors.white,
  },

  // ── Superset block ──
  supersetBlock: {
    borderWidth: 1,
    borderColor: colors.supersetLine,
    borderRadius: 12,
    overflow: 'hidden',
  },
  supersetBlockDragging: {
    opacity: 0.4,
    boxShadow: colors.dragShadow,
    borderColor: colors.supersetLineDrag,
  },
  supersetHeader: {
    gap: 10,
    paddingTop: 10,
    paddingRight: 12,
    paddingBottom: 12,
    paddingLeft: 14,
    backgroundColor: colors.supersetHeaderBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.supersetHeaderLine,
  },
  supersetHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  supersetLabel: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 9,
    lineHeight: lh(9),
    letterSpacing: em(0.16, 9),
    color: colors.superset,
  },
  // A <button> with no font-family: the system font, bold
  supersetDissolveBtn: {
    minHeight: 32,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'transparent',
    justifyContent: 'center',
  },
  supersetDissolveText: {
    ...textReset,
    fontWeight: '700',
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: em(0.08, 10),
    color: colors.textMuted,
  },
  supersetHeaderControls: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
  },
  supersetControlGroup: {
    alignItems: 'center',
    gap: 4,
  },
  supersetControlLabel: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 9,
    lineHeight: lh(9),
    letterSpacing: em(0.12, 9),
    color: colors.supersetLabelDim,
  },
  ssStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.supersetSoftLine,
    borderRadius: radii.sm,
    overflow: 'hidden',
  },
  ssStepBtn: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ssStepBtnPressed: {
    backgroundColor: colors.supersetPress,
  },
  ssStepBtnText: {
    ...textReset,
    fontSize: 18,
    lineHeight: 20,
    color: colors.superset,
  },
  ssStepVal: {
    ...textReset,
    minWidth: 28,
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: 24,
    color: colors.text,
    textAlign: 'center',
  },
  ssStepValWide: {
    minWidth: 42,
  },

  // ── Add Exercise button ──
  addExerciseBtn: {
    height: 56,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accentDashed,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // after the list: the list's 24px bottom margin (the button's 8px collapses into it)
  addAfterList: {
    marginTop: 24,
  },
  addAfterEmpty: {
    marginTop: 8,
  },
  addExerciseText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: em(0.08, 16),
    color: colors.accent,
  },

  // ── Empty state ──
  emptyState: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 48,
    paddingBottom: 24,
  },
  emptyTitle: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: lh(20),
    letterSpacing: em(0.04, 20),
    color: colors.textMuted,
    textAlign: 'center',
  },
  emptyHint: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: lh(13),
    color: colors.textMuted,
    opacity: 0.6,
    textAlign: 'center',
  },

  // ── Skeleton ──
  skeletonTitle: {
    height: 40,
    width: '55%',
    backgroundColor: colors.surface2,
    borderRadius: 4,
    marginBottom: 36,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 18,
    marginBottom: 8,
    gap: 8,
  },
  skeletonLine: {
    height: 11,
    borderRadius: 3,
    backgroundColor: colors.surface2,
  },
  skeletonLineShort: {
    width: '40%',
  },

  // ── Error ──
  errorMsg: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: lh(14),
    color: colors.danger,
    textAlign: 'center',
    paddingVertical: 40,
  },
});
