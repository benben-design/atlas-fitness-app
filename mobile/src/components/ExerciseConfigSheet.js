// mobile/src/components/ExerciseConfigSheet.js
// ─────────────────────────────────────────────────────────────
// Bottom sheet for configuring one exercise before it is added to a routine, ported from
// client/src/components/ExerciseConfigSheet.jsx + its CSS module (opened by the exercise
// picker on the routine detail).
//  - backdrop fades in over 180 ms; the sheet slides up over 260 ms
//    cubic-bezier(0.16, 1, 0.3, 1), at least 67% of the screen high; drag from the handle
//    and header, dismiss past 80 px
//  - grip pills when the exercise has grips (first grip preselected)
//  - Sets 1-10 (3); Reps 1-50 (10) or RIR 1-4 (2), which sends reps 10 + rir; a duration
//    exercise has Duration 15-300 s in 15 s steps (30) instead; Weight (empty = bodyweight,
//    the user's unit); Rest 15-300 s in 15 s steps (60)
//  - the body fades up 14 px over 220 ms when the sheet opens
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Sheet, { SheetDragZone } from './Sheet';
import Spinner from './Spinner';
import { GripPills, RepModeToggle, Stepper, WeightInput } from './ConfigInputs';
import { useAuth } from '../hooks/useAuth';
import { toKg } from '../lib/units';
import { colors, easings, em, fonts, lh, radii, spacing, textReset } from '../theme';

const DISMISS_THRESHOLD = 80;
const DEFAULT_CONFIG = { sets: 3, reps: 10, rir: 2, weight: '', rest: 60 };

// @keyframes stepIn: opacity 0 + 14 px down -> in place, 220 ms cubic-bezier(0.16, 1, 0.3, 1)
export function useStepIn(distance) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration: 220, easing: easings.slow });
  }, [p]);
  return useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * distance }],
  }));
}

// Props:
//   exercise          exercise object (exercise_name, rep_type, grips, ...)
//   onConfirm(config) called with { sets, reps, rest_secs, rir?, weight_kg?, grip? }
//   onClose           called on dismiss
//   confirmLabel      text on the confirm button (default 'Add to Workout')
export default function ExerciseConfigSheet({ exercise, onConfirm, onClose, confirmLabel = 'Add to Workout' }) {
  const { user }   = useAuth();
  const { height } = useWindowDimensions();
  const insets     = useSafeAreaInsets();
  const weightUnit = user?.weight_unit ?? 'kg';
  const isDuration = exercise.rep_type === 'duration';

  const [config,  setConfig]  = useState({ ...DEFAULT_CONFIG, reps: isDuration ? 30 : DEFAULT_CONFIG.reps }); // 30s = 2x15, a sensible isometric default
  const [repMode, setRepMode] = useState('reps'); // 'reps' | 'rir'
  const [grip,    setGrip]    = useState(exercise.grips?.[0] ?? null);
  const [busy,    setBusy]    = useState(false);

  const grips  = exercise.grips ?? [];
  const stepIn = useStepIn(14);

  function cfgSet(key, val) {
    setConfig(prev => ({ ...prev, [key]: val }));
  }

  async function handleConfirm() {
    setBusy(true);
    const built = {
      sets:      config.sets,
      reps:      repMode === 'rir' ? 10 : config.reps,
      rest_secs: config.rest,
      ...(repMode === 'rir' ? { rir: config.rir } : {}),
      ...(config.weight !== '' ? { weight_kg: toKg(config.weight, weightUnit) } : {}),
      ...(grip ? { grip } : {}),
    };
    await onConfirm(built);
    setBusy(false);
  }

  return (
    <Sheet
      onClose={onClose}
      threshold={DISMISS_THRESHOLD}
      style={[styles.sheet, { minHeight: height * 0.67 }]}
    >
      {/* ── Drag zone ── */}
      <SheetDragZone style={styles.dragZone}>
        <View style={styles.handle} />
        <View style={styles.sheetHeader}>
          <View style={styles.headerCenter}>
            <Text style={styles.sheetLabel}>ADD EXERCISE</Text>
            <Text style={styles.sheetExName} numberOfLines={1} accessibilityRole="header">{exercise.exercise_name}</Text>
            {grips.length > 0 ? <GripPills grips={grips} value={grip} onChange={setGrip} /> : null}
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={styles.closeText}>{'✕'}</Text>
          </Pressable>
        </View>
      </SheetDragZone>

      {/* ── Body ── */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={[styles.sheetBody, { paddingBottom: spacing.lg + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={[styles.bodyInner, stepIn]}>
          <View style={styles.configGrid}>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>SETS</Text>
              <Stepper value={config.sets} onChange={v => cfgSet('sets', v)} min={1} max={10} label="sets" />
            </View>

            <View style={styles.configRow}>
              {isDuration
                ? <Text style={styles.configLabel}>DURATION (S)</Text>
                : <RepModeToggle mode={repMode} onChange={setRepMode} />}
              {isDuration
                ? <Stepper value={config.reps} onChange={v => cfgSet('reps', v)} min={15} max={300} step={15} suffix="s" label="duration" />
                : repMode === 'reps'
                  ? <Stepper value={config.reps} onChange={v => cfgSet('reps', v)} min={1} max={50} label="reps" />
                  : <Stepper value={config.rir} onChange={v => cfgSet('rir', v)} min={1} max={4} label="RIR" />}
            </View>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>WEIGHT</Text>
              <WeightInput value={config.weight} onChange={v => cfgSet('weight', v)} unit={weightUnit} />
            </View>

            <View style={[styles.configRow, styles.configRowLast]}>
              <Text style={styles.configLabel}>REST</Text>
              <Stepper value={config.rest} onChange={v => cfgSet('rest', v)} min={15} max={300} step={15} suffix="s" label="rest" />
            </View>

          </View>

          <Pressable
            style={[styles.confirmBtn, busy && styles.confirmBtnDisabled]}
            onPress={handleConfirm}
            disabled={busy}
            accessibilityRole="button"
          >
            {busy ? <Spinner tone="dark" /> : <Text style={styles.confirmText}>{confirmLabel}</Text>}
          </Pressable>
        </Animated.View>
      </ScrollView>
    </Sheet>
  );
}

// Shared with SupersetConfigSheet (same rules in both CSS modules)
export const sheetStyles = StyleSheet.create({
  sheet: {
    boxShadow: colors.sheetShadow,
  },
  dragZone: {
    backgroundColor: colors.surface2,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingTop: 14,
    paddingHorizontal: spacing.lg,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerCenter: {
    flex: 1,
    minWidth: 0,
  },
  // <h3>: Bebas 18, lime, 0.03em, heading bold, line-height 1.1
  sheetTitle: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 18,
    lineHeight: 19.8,
    letterSpacing: em(0.03, 18),
    color: colors.accent,
  },
  closeText: {
    ...textReset,
    fontSize: 12,
    color: colors.textMuted,
  },
  bodyScroll: {
    flexGrow: 1,
    flexShrink: 1,
  },
  configGrid: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  configRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  configRowLast: {
    borderBottomWidth: 0,
  },
  configLabel: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 12,
    lineHeight: lh(12),
    letterSpacing: em(0.1, 12),
    color: colors.textMuted,
  },
  confirmBtn: {
    width: '100%',
    backgroundColor: colors.accent,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDisabled: {
    opacity: 0.5,
  },
  confirmText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: em(0.08, 16),
    color: colors.onAccent,
  },
});

const styles = StyleSheet.create({
  ...sheetStyles,
  // .sheetLabel: 10px, 700, 0.14em, uppercase, muted, margin-bottom 4 (a <p>: line-height 1.6)
  sheetLabel: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.14, 10),
    color: colors.textMuted,
    marginBottom: 4,
  },
  sheetExName: sheetStyles.sheetTitle,
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  bodyInner: {
    gap: spacing.lg,
  },
  confirmBtn: {
    ...sheetStyles.confirmBtn,
    height: 44,
  },
});
