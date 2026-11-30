// mobile/src/components/ExercisePicker.js
// ─────────────────────────────────────────────────────────────
// Full-screen layer for adding exercises to a saved routine, ported from
// client/src/components/ExercisePicker.jsx + its CSS module. Two modes:
//   normal mode   - "+" opens the config sheet and adds the item, "-" removes it again
//   superset mode - tap rows to select 2 or more, then "Add N as Superset" opens the
//                   superset config sheet
// While it is open the top bar and the tab bar are hidden (the Capacitor build hides both:
// body.picker-open), and the tab swipe cannot start (it covers the pages).
//
// Fixed in RN only:
//  - Android back closes the leave dialog, or closes the picker the way "✕" does (asking
//    first when something was added). On the web the back button leaves the whole routine
//    detail with the picker still open on it (App.jsx navigates back from /workouts/:id).
//  - a network error while adding or removing resets the row and the config sheet, as a
//    server failure already does; on the web authFetch throws and the "+" / "-" stays on
//    "…" (and the sheet's spinner runs) until the picker is closed
//  - an added item carries the exercise's `grips`, so the routine shows its "grip:" line at
//    once; the server's add response has no `grips` and the web shows it only after a reload
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Info, Minus, Plus } from 'lucide-react-native';
import ExerciseConfigSheet from './ExerciseConfigSheet';
import ExerciseDetailSheet from './ExerciseDetailSheet';
import Spinner from './Spinner';
import SupersetConfigSheet from './SupersetConfigSheet';
import { fetchExerciseLibrary } from '../api/exercises';
import * as routinesApi from '../api/routines';
import { useAuth } from '../hooks/useAuth';
import { useTabs } from '../hooks/useTabs';
import { tracked } from '../lib/routineDetail';
import { colors, easings, em, fonts, layout, lh, radii, spacing, textReset } from '../theme';

// Tracked, so My Workouts reloads once more when the last write lands (KNOWN_BUGS #33)
const addItem    = tracked(routinesApi.addItem);
const deleteItem = tracked(routinesApi.deleteItem);

const MUSCLE_ORDER = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'forearms', 'traps',
];

const CROSS = '✕';

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// A round or pill button with the web's :active colors
function PressBox({ style, pressedStyle, disabled, children, ...props }) {
  return (
    <Pressable
      disabled={disabled}
      style={({ pressed }) => [style, pressed && !disabled && pressedStyle]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      {...props}
    >
      {typeof children === 'function' ? children : children}
    </Pressable>
  );
}

// @keyframes fadeUp over 200 ms ease
function useFadeUp(duration = 200) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration, easing: easings.ease });
  }, [p, duration]);
  return useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 18 }],
  }));
}

// ── Leave dialog (ConfirmDiscard): a plain bottom sheet inside the picker, sliding up over
//    220 ms ease; the backdrop appears at once and a tap on it closes the dialog ──
function ConfirmDiscard({ count, supersetAdded, onLeave, onStay }) {
  const slide = useSharedValue(0);
  const h = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    opacity: h.value ? 1 : 0,
    transform: [{ translateY: (1 - slide.value) * h.value }],
  }));
  const onLayout = e => {
    if (h.value) return;
    h.value = e.nativeEvent.layout.height;
    slide.value = withTiming(1, { duration: 220, easing: easings.ease });
  };
  return (
    <View style={styles.detailBackdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onStay} accessible={false} />
      <Animated.View style={[styles.detailSheet, style]} onLayout={onLayout} accessibilityViewIsModal>
        <Text style={styles.detailMuscle}>LEAVE PICKER?</Text>
        <Text style={styles.detailName} accessibilityRole="header">Your changes are saved</Text>
        <Text style={styles.detailDesc}>
          {count > 0
            ? `You added ${count} exercise${count !== 1 ? 's' : ''}${supersetAdded ? ' and a superset' : ''} — all saved automatically.`
            : 'Your superset was saved automatically.'}
        </Text>
        <View style={styles.confirmActions}>
          <PressBox style={styles.confirmLeave} onPress={onLeave}>
            <Text style={styles.confirmLeaveText}>Leave</Text>
          </PressBox>
          <PressBox style={styles.confirmStay} onPress={onStay}>
            <Text style={styles.confirmStayText}>Keep adding</Text>
          </PressBox>
        </View>
      </Animated.View>
    </View>
  );
}

// ── Main component ─────────────────────────────────────────────
export default function ExercisePicker({ workoutId, onAdd, onRemove, onAddSuperset, onClose }) {
  const { user }   = useAuth();
  const { blurTarget, setBarsHidden } = useTabs();
  const insets     = useSafeAreaInsets();
  const weightUnit = user?.weight_unit ?? 'kg';

  const [allExercises, setAllExercises] = useState([]);
  const [query,        setQuery]        = useState('');
  const [muscle,       setMuscle]       = useState('all');
  const [loading,      setLoading]      = useState(true);
  const [loadError,    setLoadError]    = useState(false);

  // Normal mode state
  const [adding,       setAdding]       = useState(null);
  const [removing,     setRemoving]     = useState(null);
  const [added,        setAdded]        = useState(new Map()); // exerciseId -> itemId
  const [pendingEx,    setPendingEx]    = useState(null);      // exercise awaiting config

  // Superset mode state
  const [supersetMode,  setSupersetMode]  = useState(false);
  const [ssSelected,    setSsSelected]    = useState(new Set()); // selected exercise ids
  const [ssAdding,      setSsAdding]      = useState(false);
  const [supersetAdded, setSupersetAdded] = useState(false);
  const [ssConfigExs,   setSsConfigExs]   = useState(null);      // exercises pending config

  // UI state
  const [detailEx,     setDetailEx]     = useState(null);
  const [showConfirm,  setShowConfirm]  = useState(false);
  const [searchFocus,  setSearchFocus]  = useState(false);
  const searchRef = useRef(null);
  const fadeUp = useFadeUp();

  const hasChanges = added.size > 0 || supersetAdded;

  function handleClose() {
    if (hasChanges) { setShowConfirm(true); return; }
    onClose();
  }

  function toggleSupersetMode() {
    setSupersetMode(m => !m);
    setSsSelected(new Set());
  }

  function toggleSsSelect(exerciseId) {
    setSsSelected(prev => {
      const next = new Set(prev);
      if (next.has(exerciseId)) next.delete(exerciseId);
      else next.add(exerciseId);
      return next;
    });
  }

  // body.picker-open: hide the top bar and the tab bar while the picker is open
  useEffect(() => {
    setBarsHidden(true);
    return () => setBarsHidden(false);
  }, [setBarsHidden]);

  useEffect(() => {
    let alive = true;
    fetchExerciseLibrary()
      .then(r => r.json())
      .then(json => { if (!alive) return; if (json.success) setAllExercises(json.data); else setLoadError(true); })
      .catch(() => { if (alive) setLoadError(true); })
      .finally(() => { if (alive) setLoading(false); });
    // No focus on open (Ben, 2026-11-30; the web focuses the search): the keyboard comes up
    // only when the search field is tapped, so the list is fully visible from the start.
    return () => { alive = false; };
  }, []);

  // A tap on anything but the search closes the keyboard, as in Chrome (a tap moves focus off
  // the input). React Native keeps an input focused through button taps, and the config
  // sheet's Modal would hand focus back to it on close, reopening the keyboard.
  const blurSearch = () => { if (searchRef.current?.isFocused()) Keyboard.dismiss(); };
  const withBlur = fn => (...args) => { blurSearch(); return fn(...args); };

  // Android back (RN only, see the header). The sheets are Modals and close themselves first.
  const backRef = useRef(null);
  backRef.current = () => {
    if (showConfirm) setShowConfirm(false);
    else handleClose();
    return true;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => backRef.current());
    return () => sub.remove();
  }, []);

  // ── Derived lists ──────────────────────────────────────────
  const muscleGroups = [
    'all',
    ...MUSCLE_ORDER.filter(m => allExercises.some(e => e.muscle_group === m)),
  ];

  const filtered = allExercises.filter(ex => {
    const matchesMuscle = muscle === 'all' || ex.muscle_group === muscle;
    const matchesQuery  = !query || ex.exercise_name.toLowerCase().includes(query.toLowerCase());
    return matchesMuscle && matchesQuery;
  });

  // ── Normal mode handlers ───────────────────────────────────
  function handleAdd(exercise) {
    if (adding || added.has(exercise.id)) return;
    setPendingEx(exercise);
  }

  async function handleExerciseConfirm(config) {
    if (!pendingEx || adding) return;
    const exercise = pendingEx;
    setAdding(exercise.id);
    let json = null;
    try {
      const res = await addItem(workoutId, exercise.id, config);
      json = await res.json();
    } catch {
      json = null;   // network error: same outcome as a server failure (RN only)
    }
    setAdding(null);
    setPendingEx(null);
    if (json?.success) {
      setAdded(prev => new Map([...prev, [exercise.id, json.data.id]]));
      onAdd({ ...json.data, grips: exercise.grips ?? null });   // grips: RN only
    }
  }

  async function handleRemove(exercise) {
    const itemId = added.get(exercise.id);
    if (!itemId || removing) return;
    setRemoving(exercise.id);
    let json = null;
    try {
      const res = await deleteItem(workoutId, itemId);
      json = await res.json();
    } catch {
      json = null;
    }
    setRemoving(null);
    if (json?.success) {
      setAdded(prev => { const m = new Map(prev); m.delete(exercise.id); return m; });
      onRemove?.(itemId);
    }
  }

  // ── Superset mode handler ──────────────────────────────────
  function handleAddAsSuperset() {
    if (ssSelected.size < 2) return;
    const selectedExercises = [...ssSelected]
      .map(id => allExercises.find(e => e.id === id))
      .filter(Boolean);
    setSsConfigExs(selectedExercises);
  }

  async function handleSupersetConfirm(configs, rest_secs, rounds) {
    if (ssAdding) return;
    setSsAdding(true);
    const saved = await onAddSuperset?.([...ssSelected], configs, rest_secs, rounds, ssConfigExs);
    setSsAdding(false);
    setSsConfigExs(null);
    // A failed superset keeps the mode and the selection, so it can be tried again, and is
    // never reported as saved by the leave dialog (#31, RN only)
    if (!saved) return;
    setSsSelected(new Set());
    setSupersetMode(false);
    setSupersetAdded(true);
  }

  // ── Row ────────────────────────────────────────────────────
  function renderRow({ item: ex, index }) {
    const isAdded    = added.has(ex.id);
    const isAdding   = adding === ex.id;
    const isRemoving = removing === ex.id;
    const isChecked  = ssSelected.has(ex.id);
    // In superset mode, already individually added items can't be selected
    const ssDisabled = supersetMode && isAdded;
    const last = index === filtered.length - 1;

    const content = (
      <>
        {supersetMode ? (
          <View style={[styles.checkbox, isChecked && styles.checkboxOn]}>
            {isChecked ? <Text style={styles.checkText}>{'✓'}</Text> : null}
          </View>
        ) : null}

        <View style={styles.rowInfo}>
          <Text style={styles.rowName} numberOfLines={1}>{ex.exercise_name}</Text>
          <Text style={styles.rowMuscle}>{ex.muscle_group.toUpperCase()}</Text>
        </View>

        {!supersetMode ? (
          <View style={styles.rowActions}>
            <PressBox
              style={[styles.roundBtn, styles.dotsBtn]}
              pressedStyle={styles.accentPressed}
              onPress={withBlur(() => setDetailEx(ex))}
              accessibilityLabel="Exercise details"
            >
              {({ pressed }) => <Info size={15} strokeWidth={2} color={pressed ? colors.accent : colors.textMuted} />}
            </PressBox>
            {isAdded ? (
              <PressBox
                style={[styles.roundBtn, styles.addSize, styles.removeBtn, isRemoving && styles.btnDisabled]}
                pressedStyle={styles.removePressed}
                onPress={withBlur(() => handleRemove(ex))}
                disabled={isRemoving}
                accessibilityLabel="Remove"
              >
                {isRemoving
                  ? <Text style={[styles.btnEllipsis, styles.removeEllipsis]}>{'…'}</Text>
                  : <Minus size={16} strokeWidth={2.5} color={colors.danger} />}
              </PressBox>
            ) : (
              <PressBox
                style={[styles.roundBtn, styles.addSize, isAdding && styles.btnDisabled]}
                pressedStyle={styles.accentPressedStrong}
                onPress={withBlur(() => handleAdd(ex))}
                disabled={isAdding}
                accessibilityLabel="Add"
              >
                {({ pressed }) => (isAdding
                  ? <Text style={styles.btnEllipsis}>{'…'}</Text>
                  : <Plus size={16} strokeWidth={2.5} color={pressed ? colors.accent : colors.textMuted} />)}
              </PressBox>
            )}
          </View>
        ) : null}
      </>
    );

    const rowStyle = [
      styles.row,
      last && styles.rowLast,
      supersetMode && isChecked && styles.rowChecked,
      ssDisabled && styles.rowDisabled,
    ];

    return supersetMode ? (
      <Pressable
        style={rowStyle}
        onPress={!ssDisabled ? withBlur(() => toggleSsSelect(ex.id)) : undefined}
        disabled={ssDisabled}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isChecked, disabled: ssDisabled }}
      >
        {content}
      </Pressable>
    ) : (
      <View style={rowStyle}>{content}</View>
    );
  }

  const listEmpty = loading ? (
    <View style={styles.loadingState}><Spinner /></View>
  ) : loadError ? (
    <Text style={styles.emptyState}>Could not load exercises {'—'} please refresh</Text>
  ) : (
    <Text style={styles.emptyState}>No exercises match your search</Text>
  );

  const ssCount = ssSelected.size;
  const ssDisabledBtn = ssCount < 2 || ssAdding;

  // ──────────────────────────────────────────────────────────
  return (
    <Animated.View style={[styles.overlay, fadeUp]}>
      {/* ── Top bar ── */}
      <View style={[styles.topBar, { paddingTop: spacing.lg + insets.top }]}>
        <PressBox style={styles.closeBtn} pressedStyle={styles.accentPressed} onPress={withBlur(handleClose)} accessibilityLabel="Close">
          {({ pressed }) => <Text style={[styles.closeText, pressed && styles.accentText]}>{CROSS}</Text>}
        </PressBox>
        <Text style={styles.title} accessibilityRole="header">
          {supersetMode ? 'Create Superset' : 'Add Exercise'}
        </Text>
        <PressBox
          style={[styles.doneBtn, hasChanges && styles.doneBtnActive]}
          pressedStyle={styles.accentPressed}
          onPress={withBlur(onClose)}
        >
          {({ pressed }) => (
            <Text style={[styles.doneText, (hasChanges || pressed) && styles.accentText]}>Done</Text>
          )}
        </PressBox>
      </View>

      {/* ── Search ── */}
      <View style={styles.searchWrap}>
        <TextInput
          ref={searchRef}
          style={[styles.search, searchFocus && styles.searchFocused]}
          placeholder={'Search exercises…'}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          onFocus={() => setSearchFocus(true)}
          onBlur={() => setSearchFocus(false)}
          selectionColor={colors.accent}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query ? (
          <Pressable style={styles.clearSearch} onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search">
            <Text style={styles.clearText}>{CROSS}</Text>
          </Pressable>
        ) : null}
      </View>

      {/* ── Superset toggle (below search) ── */}
      <View style={styles.supersetToggleRow}>
        <Pressable
          style={[styles.supersetToggle, supersetMode && styles.supersetToggleActive]}
          onPress={withBlur(toggleSupersetMode)}
          accessibilityRole="button"
        >
          <Text style={[styles.supersetToggleText, supersetMode && styles.supersetToggleTextActive]}>
            {supersetMode ? `${CROSS} Cancel Superset` : '+ Create Superset'}
          </Text>
        </Pressable>
      </View>

      {/* ── Muscle filter chips ── */}
      <ScrollView
        horizontal
        style={styles.chipsScroll}
        contentContainerStyle={styles.chips}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {muscleGroups.map(m => (
          <Pressable
            key={m}
            style={[styles.chip, muscle === m && styles.chipActive]}
            onPress={withBlur(() => setMuscle(m))}
            accessibilityRole="button"
            accessibilityState={{ selected: muscle === m }}
          >
            <Text style={[styles.chipText, muscle === m && styles.accentText]}>
              {(m === 'all' ? 'All' : capitalize(m)).toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* ── Exercise list ── */}
      <FlatList
        style={styles.listScroll}
        contentContainerStyle={[styles.list, supersetMode && styles.listWithFooter]}
        data={loading || loadError ? [] : filtered}
        keyExtractor={ex => String(ex.id)}
        renderItem={renderRow}
        extraData={[added, adding, removing, ssSelected, supersetMode]}
        ListEmptyComponent={listEmpty}
        keyboardShouldPersistTaps="handled"
        // Dragging the list closes the keyboard (Ben, 2026-11-30; Chrome keeps it open)
        keyboardDismissMode="on-drag"
        overScrollMode="never"
        initialNumToRender={14}
      />

      {/* ── Superset floating button ── */}
      {supersetMode ? (
        <Pressable
          style={({ pressed }) => [styles.ssFloat, ssDisabledBtn && styles.ssFloatDisabled, pressed && !ssDisabledBtn && styles.ssFloatPressed]}
          disabled={ssDisabledBtn}
          onPress={withBlur(handleAddAsSuperset)}
          accessibilityRole="button"
          accessibilityState={{ disabled: ssDisabledBtn }}
        >
          <Text style={styles.ssFloatText}>
            {ssAdding
              ? 'Adding…'
              : ssCount < 2
                ? `Select ${2 - ssCount} more`
                : `Add ${ssCount} as Superset`}
          </Text>
        </Pressable>
      ) : null}

      {showConfirm ? (
        <ConfirmDiscard
          count={added.size}
          supersetAdded={supersetAdded}
          onLeave={onClose}
          onStay={() => setShowConfirm(false)}
        />
      ) : null}

      {detailEx ? (
        <ExerciseDetailSheet exercise={detailEx} onClose={() => setDetailEx(null)} blurTarget={blurTarget} />
      ) : null}
      {ssConfigExs ? (
        <SupersetConfigSheet
          exercises={ssConfigExs}
          onConfirm={handleSupersetConfirm}
          onClose={() => setSsConfigExs(null)}
          weightUnit={weightUnit}
        />
      ) : null}
      {pendingEx ? (
        <ExerciseConfigSheet
          exercise={pendingEx}
          onConfirm={handleExerciseConfirm}
          onClose={() => setPendingEx(null)}
        />
      ) : null}
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles (ExercisePicker.module.css)
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },

  // ── Top bar ──
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    ...textReset,
    fontSize: 12.8,
    color: colors.textMuted,
  },
  accentPressed: {
    borderColor: colors.accent,
    backgroundColor: colors.accentPress,
  },
  accentPressedStrong: {
    borderColor: colors.accent,
    backgroundColor: colors.accentPressStrong,
  },
  accentText: {
    color: colors.accent,
  },
  doneBtn: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  doneBtnActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentDone,
  },
  doneText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 17,
    color: colors.textMuted,
  },
  // <h2 class="title">: Bebas 22, 0.04em, heading bold, line-height 1.1
  title: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 22,
    lineHeight: 24.2,
    letterSpacing: em(0.04, 22),
    color: colors.text,
  },

  // ── Search ──
  searchWrap: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  search: {
    ...textReset,
    height: 44,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 14,
    paddingLeft: 14,
    paddingRight: 40,
    paddingVertical: 0,
  },
  searchFocused: {
    borderColor: colors.accent,
  },
  // right: 24 + 10 px, centred on the input (top 50% of the wrap + 8 px)
  clearSearch: {
    position: 'absolute',
    right: spacing.lg + 10,
    top: spacing.md,
    height: 44,
    justifyContent: 'center',
    padding: 4,
  },
  clearText: {
    ...textReset,
    fontSize: 12,
    color: colors.textMuted,
  },

  // ── Superset toggle ──
  supersetToggleRow: {
    paddingTop: 8,
    paddingHorizontal: spacing.lg,
    alignItems: 'flex-start',
  },
  supersetToggle: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  supersetToggleActive: {
    borderColor: colors.dangerFaint,
    backgroundColor: colors.dangerToggleBg,
  },
  supersetToggleText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    lineHeight: 14,
    color: colors.textMuted,
  },
  supersetToggleTextActive: {
    color: colors.danger,
  },

  // ── Chips ── (buttons with no font-family: the system font, bold)
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chips: {
    gap: 6,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: 10,
  },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    borderColor: colors.accent,
  },
  chipText: {
    ...textReset,
    fontWeight: '700',
    fontSize: 10.88,
    lineHeight: 13,
    letterSpacing: em(0.08, 10.88),
    color: colors.textMuted,
  },

  // ── List ──
  listScroll: {
    flex: 1,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  listWithFooter: {
    paddingBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.rowLine,
    gap: spacing.md,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowChecked: {
    backgroundColor: colors.supersetChecked,
  },
  rowDisabled: {
    opacity: 0.35,
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: em(0.02, 15),
    color: colors.text,
  },
  rowMuscle: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.1, 10),
    color: colors.textMuted,
    marginTop: 2,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roundBtn: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  addSize: {
    width: 30,
    height: 30,
  },
  removeBtn: {
    borderColor: colors.dangerHalf,
    backgroundColor: colors.dangerTint,
  },
  removePressed: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerPressStrong,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnEllipsis: {
    ...textReset,
    fontSize: 18,
    lineHeight: 20,
    color: colors.textMuted,
  },
  removeEllipsis: {
    fontSize: 20,
    lineHeight: 22,
    color: colors.danger,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: colors.superset,
    borderColor: colors.superset,
  },
  checkText: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 14,
    color: colors.black,
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyState: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: lh(14),
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.xxl,
  },

  // ── Superset floating button ──
  ssFloat: {
    alignSelf: 'center',
    marginTop: spacing.md,
    marginBottom: layout.tabBarHeight + spacing.md,
    height: 44,
    paddingHorizontal: 28,
    borderRadius: 100,
    backgroundColor: colors.superset,
    justifyContent: 'center',
    boxShadow: colors.ssFloatShadow,
  },
  ssFloatDisabled: {
    opacity: 0.45,
  },
  ssFloatPressed: {
    filter: [{ brightness: 0.95 }],
  },
  ssFloatText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 18,
    color: colors.black,
  },

  // ── Leave dialog ──
  detailBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlayDim,
    justifyContent: 'flex-end',
  },
  detailSheet: {
    width: '100%',
    minHeight: '60%',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 28,
    paddingHorizontal: spacing.lg,
    paddingBottom: 40,
  },
  detailMuscle: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.12, 10),
    color: colors.accent,
    marginBottom: 8,
  },
  // <h3 class="detailName">: Bebas 26, 0.03em, heading bold, line-height 1.1
  detailName: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 26,
    lineHeight: 28.6,
    letterSpacing: em(0.03, 26),
    color: colors.text,
    marginBottom: 14,
    paddingRight: 40,
  },
  detailDesc: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: lh(14),
    color: colors.textMuted,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  confirmLeave: {
    flex: 1,
    height: 44,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLeaveText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 18,
    color: colors.textMuted,
  },
  confirmStay: {
    flex: 1,
    height: 44,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmStayText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 18,
    color: colors.black,
  },
});
