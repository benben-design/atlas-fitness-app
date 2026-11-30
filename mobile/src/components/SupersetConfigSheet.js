// mobile/src/components/SupersetConfigSheet.js
// ─────────────────────────────────────────────────────────────
// Bottom sheet for configuring a superset before it is saved, ported from
// client/src/components/SupersetConfigSheet.jsx + its CSS module (opened by the exercise
// picker in superset mode).
//  - same backdrop, slide and drag as ExerciseConfigSheet (180 / 260 ms, dismiss past 80 px);
//    70% of the screen high
//  - header: "Superset" / "N exercises", Rounds 1-20 (3) and Rest 15-300 s in 15 s steps
//    (60) as small lime steppers, close button
//  - one card per exercise: Reps 1-50 (10) and Weight (empty = bodyweight, the user's unit);
//    each card fades up 12 px over 220 ms
//  - "Add Superset" (76 px high) calls onConfirm(configs, rest_secs, rounds)
// The body's bottom padding is the tab bar height + 24, as on the web (the tab bar itself is
// hidden while the picker is open).
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import Sheet, { SheetDragZone } from './Sheet';
import Spinner from './Spinner';
import { Stepper, WeightInput } from './ConfigInputs';
import { sheetStyles, useStepIn } from './ExerciseConfigSheet';
import { colors, em, fonts, layout, lh, spacing, textReset } from '../theme';

const DISMISS_THRESHOLD = 80;

function ExerciseCard({ exercise, config, onChange, weightUnit }) {
  const stepIn = useStepIn(12);
  return (
    <Animated.View style={stepIn}>
      <Text style={styles.exerciseName}>{exercise.exercise_name.toUpperCase()}</Text>
      <View style={styles.configGrid}>
        <View style={styles.configRow}>
          <Text style={styles.configLabel}>REPS</Text>
          <Stepper value={config.reps} onChange={v => onChange('reps', v)} min={1} max={50} variant="compact" label="reps" />
        </View>
        <View style={[styles.configRow, styles.configRowLast]}>
          <Text style={styles.configLabel}>WEIGHT</Text>
          <WeightInput value={config.weight} onChange={v => onChange('weight', v)} unit={weightUnit} height={32} />
        </View>
      </View>
    </Animated.View>
  );
}

// Props:
//   exercises  array of exercise objects (id, exercise_name, ...)
//   onConfirm(configs, rest_secs, rounds)  called on "Add Superset"
//   onClose    called on dismiss
export default function SupersetConfigSheet({ exercises, onConfirm, onClose, weightUnit = 'kg' }) {
  const { height } = useWindowDimensions();
  const [configs, setConfigs] = useState(() =>
    Object.fromEntries(exercises.map(ex => [ex.id, { reps: 10, weight: '' }]))
  );
  const [rounds, setRounds] = useState(3);
  const [rest, setRest]     = useState(60);
  const [busy, setBusy]     = useState(false);

  function setCfg(exerciseId, key, val) {
    setConfigs(prev => ({
      ...prev,
      [exerciseId]: { ...prev[exerciseId], [key]: val },
    }));
  }

  async function handleConfirm() {
    setBusy(true);
    await onConfirm(configs, rest, rounds);
    setBusy(false);
  }

  return (
    <Sheet
      onClose={onClose}
      threshold={DISMISS_THRESHOLD}
      style={[styles.sheet, { height: height * 0.7 }]}
    >
      {/* ── Drag zone ── */}
      <SheetDragZone style={styles.dragZone}>
        <View style={styles.handle} />
        <View style={styles.sheetHeader}>
          <View style={styles.headerCenter}>
            <Text style={styles.supersetCaption}>Superset</Text>
            <Text style={styles.sheetSubtitle} accessibilityRole="header">{exercises.length} exercises</Text>
          </View>
          <View style={styles.headerControls}>
            <View style={styles.controlGroup}>
              <Text style={styles.controlLabel}>ROUNDS</Text>
              <Stepper value={rounds} onChange={setRounds} min={1} max={20} variant="header" label="rounds" />
            </View>
            <View style={styles.controlGroup}>
              <Text style={styles.controlLabel}>REST</Text>
              <Stepper value={rest} onChange={setRest} min={15} max={300} step={15} suffix="s" variant="header" label="rest" />
            </View>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={styles.closeText}>{'✕'}</Text>
          </Pressable>
        </View>
      </SheetDragZone>

      {/* ── Body ── */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.sheetBody}
        keyboardShouldPersistTaps="handled"
      >
        {exercises.map(ex => (
          <ExerciseCard
            key={ex.id}
            exercise={ex}
            config={configs[ex.id]}
            onChange={(key, val) => setCfg(ex.id, key, val)}
            weightUnit={weightUnit}
          />
        ))}

        <Pressable
          style={[styles.confirmBtn, busy && styles.confirmBtnDisabled]}
          onPress={handleConfirm}
          disabled={busy}
          accessibilityRole="button"
        >
          {busy ? <Spinner tone="dark" /> : <Text style={styles.confirmText}>Add Superset</Text>}
        </Pressable>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  ...sheetStyles,
  // .supersetCaption: DM Sans 11 / 500, muted, margin-bottom 2 (a <p>: line-height 1.6)
  supersetCaption: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '500',
    fontSize: 11,
    lineHeight: lh(11),
    color: colors.textMuted,
    marginBottom: 2,
  },
  sheetSubtitle: sheetStyles.sheetTitle,
  headerControls: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  controlGroup: {
    alignItems: 'center',
    gap: 4,
  },
  // 9px / 800 (DM Sans 600, the heaviest loaded), 0.12em
  controlLabel: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 9,
    lineHeight: lh(9),
    letterSpacing: em(0.12, 9),
    color: colors.textMuted,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: layout.tabBarHeight + spacing.lg,
    gap: 10,
  },
  // .exerciseName: a <p>, Bebas 13, 0.08em, uppercase, muted, padding 0 4 6, line-height 1.6
  exerciseName: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: em(0.08, 13),
    color: colors.textMuted,
    paddingHorizontal: 4,
    paddingBottom: 6,
  },
  confirmBtn: {
    ...sheetStyles.confirmBtn,
    height: 76,
    marginTop: 4,
  },
});
