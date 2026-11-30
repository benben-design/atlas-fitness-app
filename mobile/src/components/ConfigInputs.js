// mobile/src/components/ConfigInputs.js
// ─────────────────────────────────────────────────────────────
// Input pieces shared by the routine config sheets (steps 04, 05, 06, 10). Each one is drawn
// the same way by every web sheet that uses it; where the sheets differ, a variant says so.
//
//  Stepper        `Stepper` in ExerciseConfigSheet.jsx, SupersetConfigSheet.jsx and
//                 AddToWorkoutSheet.jsx (same contract in all three): "−" / "+" clamp to min
//                 and max by `step`, each button disabled (opacity 0.25) at its end.
//                 variant 'config'  44 x 44 buttons (ExerciseConfigSheet, AddToWorkoutSheet)
//                 variant 'compact' 32 x 32 buttons (SupersetConfigSheet rows)
//                 variant 'header'  28 x 32 lime buttons, small value (SupersetConfigSheet
//                                   header: Rounds and Rest)
//  RepModeToggle  "Reps / RIR" text toggle. size 12 in the sheets, 10 (13 px high row) in the
//                 routine detail's inline editor.
//  WeightInput    the sheets' weight field: a Bebas number, the "bodyweight" placeholder in
//                 small DM Sans capitals, and the unit after it once something is typed.
//                 height 44 (config sheets) or 32 (superset sheet).
//  GripPills      "Grip" with one pill per allowed grip (the config sheets' header).
//
// The value is always the user's unit; conversion to kg happens where the item is built
// (toKg in src/lib/units.js), as on the web. Hover styles are dropped; the web defines no
// :active state for these buttons.
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GRIP_LABELS } from '../data/grips';
import { colors, em, fonts, radii, textReset } from '../theme';

const MINUS = '−';

// ─────────────────────────────────────────────────────────────
// Stepper
// ─────────────────────────────────────────────────────────────

const STEPPER_SIZES = {
  config:  { btnW: 44, btnH: 44, valueMin: 44, valueSize: 16, valuePadV: 6, valuePadH: 4, btnSize: 18, btnColor: colors.textMuted },
  compact: { btnW: 32, btnH: 32, valueMin: 44, valueSize: 16, valuePadV: 6, valuePadH: 4, btnSize: 18, btnColor: colors.textMuted },
  header:  { btnW: 28, btnH: 32, valueMin: 26, valueSize: 14, valuePadV: 5, valuePadH: 2, btnSize: 17, btnColor: colors.accent },
};

export function Stepper({ value, onChange, min = 1, max = 99, step = 1, suffix = '', variant = 'config', label }) {
  const s = STEPPER_SIZES[variant];
  const atMin = value <= min;
  const atMax = value >= max;

  const btn = (text, disabled, onPress, a11y) => (
    <Pressable
      style={[{ width: s.btnW, height: s.btnH }, styles.stepBtn, disabled && styles.stepBtnDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label ? `${a11y} ${label}` : a11y}
      accessibilityState={{ disabled }}
    >
      <Text style={[styles.stepBtnText, { fontSize: s.btnSize, lineHeight: s.btnSize, color: s.btnColor }]}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.stepper}>
      {btn(MINUS, atMin, () => onChange(Math.max(min, value - step)), 'Decrease')}
      {/* The value box is only as high as its text plus padding (line-height 1), so its side
          borders are shorter than the buttons, as in the browser. */}
      <View style={[styles.stepValueBox, { minWidth: s.valueMin, paddingVertical: s.valuePadV, paddingHorizontal: s.valuePadH }]}>
        <Text style={[styles.stepValue, { fontSize: s.valueSize, lineHeight: s.valueSize, letterSpacing: em(0.04, s.valueSize) }]}>
          {value}
          {suffix ? <Text style={styles.stepSuffix}>{suffix}</Text> : null}
        </Text>
      </View>
      {btn('+', atMax, () => onChange(Math.min(max, value + step)), 'Increase')}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// RepModeToggle
// ─────────────────────────────────────────────────────────────

export function RepModeToggle({ mode, onChange, size = 12 }) {
  const item = (key, text) => (
    <Pressable
      onPress={() => onChange(key)}
      accessibilityRole="button"
      accessibilityState={{ selected: mode === key }}
      hitSlop={6}
    >
      <Text
        style={[
          styles.repModeBtn,
          { fontSize: size, lineHeight: size, letterSpacing: em(0.1, size) },
          mode === key && styles.repModeBtnActive,
        ]}
      >
        {text}
      </Text>
    </Pressable>
  );
  return (
    <View style={[styles.repModeRow, size === 10 && styles.repModeRowSmall]}>
      {item('reps', 'REPS')}
      <Text style={[styles.repModeSep, { fontSize: size, lineHeight: size }]}>/</Text>
      {item('rir', 'RIR')}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// WeightInput
// ─────────────────────────────────────────────────────────────

export function WeightInput({ value, onChange, unit, height = 44, onFocus, onBlur }) {
  const [focused, setFocused] = useState(false);
  const empty = value === '';
  return (
    <View style={styles.weightRow}>
      <TextInput
        style={[
          styles.weightInput,
          { height },
          // The placeholder has its own font on the web (::placeholder); a TextInput has one
          // font, so it switches while the field is empty.
          empty ? styles.weightInputEmpty : null,
          focused && styles.weightInputFocused,
        ]}
        value={value}
        // A numeric keyboard may offer "," as the decimal mark: read it as "." (#35, RN only)
        onChangeText={t => onChange(t.replace(/,/g, '.'))}
        placeholder="BODYWEIGHT"
        placeholderTextColor={colors.textMutedPlaceholder}
        keyboardType="numeric"
        selectionColor={colors.accent}
        onFocus={e => { setFocused(true); onFocus?.(e); }}
        onBlur={e => { setFocused(false); onBlur?.(e); }}
        accessibilityLabel="Weight"
      />
      {!empty ? <Text style={styles.weightUnit}>{unit.toUpperCase()}</Text> : null}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// GripPills
// ─────────────────────────────────────────────────────────────

export function GripPills({ grips, value, onChange }) {
  return (
    <View style={styles.headerGrips}>
      <Text style={styles.gripLabel}>GRIP</Text>
      {grips.map(g => (
        <Pressable
          key={g}
          style={[styles.gripPill, value === g && styles.gripPillActive]}
          onPress={() => onChange(g)}
          accessibilityRole="button"
          accessibilityState={{ selected: value === g }}
        >
          <Text style={[styles.gripPillText, value === g && styles.gripPillTextActive]}>
            {GRIP_LABELS[g] ?? g}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // .stepper
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    overflow: 'hidden',
  },
  stepBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.25,
  },
  // A <button> with no font-family: the system font, weight 300
  stepBtnText: {
    ...textReset,
    fontWeight: '300',
    textAlign: 'center',
  },
  stepValueBox: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  stepValue: {
    ...textReset,
    fontFamily: fonts.display,
    color: colors.text,
    textAlign: 'center',
  },
  // .stepSuffix: 11px, weight 700 (DM Sans 600), 0.06em, muted, margin-left 1px
  stepSuffix: {
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    letterSpacing: em(0.06, 11),
    color: colors.textMuted,
  },

  // .repModeRow
  repModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  repModeRowSmall: {
    height: 13,
  },
  repModeBtn: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    color: colors.textMuted,
    opacity: 0.45,
  },
  repModeBtnActive: {
    color: colors.accent,
    opacity: 1,
  },
  repModeSep: {
    ...textReset,
    fontFamily: fonts.body,
    color: colors.border,
  },

  // .weightRow / .weightInput
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weightInput: {
    ...textReset,
    width: 110,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 16,
    letterSpacing: em(0.04, 16),
    paddingHorizontal: 10,
    paddingVertical: 0,
    textAlign: 'center',
  },
  // ::placeholder: DM Sans 11 / 600, 0.06em, uppercase
  weightInputEmpty: {
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    letterSpacing: em(0.06, 11),
  },
  weightInputFocused: {
    borderColor: colors.accent,
  },
  weightUnit: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    letterSpacing: em(0.1, 11),
    color: colors.textMuted,
  },

  // .headerGrips
  headerGrips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 7,
  },
  gripLabel: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 10,
    letterSpacing: em(0.12, 10),
    color: colors.textMuted,
    opacity: 0.6,
    marginRight: 2,
  },
  gripPill: {
    height: 22,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 99,
    justifyContent: 'center',
  },
  gripPillActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentTint,
  },
  gripPillText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: em(0.1, 11),
    color: colors.textMuted,
  },
  gripPillTextActive: {
    color: colors.accent,
  },
});
