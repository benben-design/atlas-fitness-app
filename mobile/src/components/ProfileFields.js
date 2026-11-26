// mobile/src/components/ProfileFields.js
// ─────────────────────────────────────────────────────────────
// The profile fields of client/src/pages/OnboardingPage.jsx (+ OnboardingPage.module.css,
// .profile* rules), shared with the Profile page: section with label and error, avatar color
// circles, gender pills, date of birth, number input, unit toggle (kg/lbs, cm/ft).
// They are controlled: the screen owns the values and the conversions, as on the web.
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { AVATAR_COLORS, GENDERS } from '../data/onboarding';
import { fromDateString, maxDobString, toDateString } from '../lib/age';
import { colors, easings, em, fonts, lh, radii, textReset } from '../theme';

const FIELD_HEIGHT = 44;
const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);
const TRANSITION = 150;   // the fields' `transition: ... 0.15s` (CSS default easing: ease)

// A 0 -> 1 value that follows `on` with the fields' 150ms ease transition.
function useTransition(on) {
  const value = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    value.value = withTiming(on ? 1 : 0, { duration: TRANSITION, easing: easings.ease });
  }, [on, value]);
  return value;
}

// Border of an input: the accent at half strength while focused; an error always wins
// (`.profileInputError` is !important). Both ease over the same 150ms.
function useFieldBorder(focused, hasError) {
  const focus = useTransition(focused);
  const error = useTransition(hasError);
  return useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      error.value,
      [0, 1],
      [interpolateColor(focus.value, [0, 1], [colors.border, colors.accentFocus]), colors.danger],
    ),
  }));
}

// ─────────────────────────────────────────────────────────────
// Section: label, content, error
// ─────────────────────────────────────────────────────────────

export function FieldSection({ label, error, children }) {
  return (
    <View style={styles.section}>
      {label != null && <Text style={styles.label}>{label}</Text>}
      {children}
      {error ? <FieldError text={error} /> : null}
    </View>
  );
}

export function FieldError({ text }) {
  return <Text style={styles.fieldError}>{text}</Text>;
}

// ─────────────────────────────────────────────────────────────
// Avatar color circles
// ─────────────────────────────────────────────────────────────

export function AvatarColorPicker({ value, onChange }) {
  return (
    <View style={styles.colorGrid}>
      {AVATAR_COLORS.map(c => (
        <ColorCircle key={c} color={c} active={value === c} onPress={() => onChange(c)} />
      ))}
    </View>
  );
}

function ColorCircle({ color, active, onPress }) {
  const on = useTransition(active);
  // border, ring (box-shadow 0 0 0 3px) and scale all ease over 150ms
  const style = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], ['rgba(255, 255, 255, 0)', colors.white]),
    boxShadow: `0 0 0 3px rgba(255, 255, 255, ${0.25 * on.value})`,
    transform: [{ scale: 1 + 0.1 * on.value }],
  }));
  return (
    <Pressable onPress={onPress} accessibilityLabel={color} accessibilityRole="button">
      <Animated.View style={[styles.colorCircle, { backgroundColor: color }, style]} />
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Gender pills (tapping the selected one clears it; the screen decides)
// ─────────────────────────────────────────────────────────────

export function GenderPills({ value, error, onPress }) {
  return (
    <View style={styles.genderRow}>
      {GENDERS.map(g => (
        <GenderPill
          key={g.value}
          label={g.label}
          active={value === g.value}
          error={Boolean(error)}
          onPress={() => onPress(g.value)}
        />
      ))}
    </View>
  );
}

function GenderPill({ label, active, error, onPress }) {
  const on = useTransition(active);
  const failed = useTransition(error);
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [colors.surface, colors.accentTint]),
    borderColor: interpolateColor(
      failed.value,
      [0, 1],
      [interpolateColor(on.value, [0, 1], [colors.border, colors.accent]), colors.dangerFaint],
    ),
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [colors.textMuted, colors.accent]),
  }));
  return (
    <Pressable style={styles.genderSlot} onPress={onPress} accessibilityRole="button">
      <Animated.View style={[styles.genderBtn, boxStyle]}>
        <Animated.Text style={[styles.genderText, textStyle]}>{label}</Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Date of birth: the web's <input type="date" max={today}>. On Android Chrome that field is
// blank until a date is set, shows the date in the phone's short numeric format, and opens
// the system date dialog with Chrome's buttons (Clear, Cancel, Set) on tap.
// ─────────────────────────────────────────────────────────────

const dateFormat = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' });

export function DateField({ value, error, onChange }) {
  const [open, setOpen] = useState(false);
  const borderStyle = useFieldBorder(open, Boolean(error));

  function openPicker() {
    setOpen(true);
    DateTimePickerAndroid.open({
      mode:          'date',
      value:         value ? fromDateString(value) : new Date(),
      maximumDate:   fromDateString(maxDobString()),
      positiveButton: { label: 'Set' },
      neutralButton: { label: 'Clear' },
      onValueChange: (_event, date) => { setOpen(false); onChange(toDateString(date)); },
      onNeutralButtonPress: () => { setOpen(false); onChange(''); },
      onDismiss:     () => setOpen(false),
      onError:       () => setOpen(false),
    });
  }

  return (
    <Pressable onPress={openPicker} accessibilityRole="button" accessibilityLabel="Date of birth">
      <Animated.View style={[styles.dateInput, borderStyle]}>
        <Text style={styles.dateText}>{value ? dateFormat.format(fromDateString(value)) : ''}</Text>
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Number input (.profileNumberInput, or .profileNumberInputSm with `small`)
// ─────────────────────────────────────────────────────────────

export function NumberInput({ small = false, error = false, decimal = true, value, onChangeText, placeholder }) {
  const [focused, setFocused] = useState(false);
  const borderStyle = useFieldBorder(focused, error);
  return (
    <AnimatedTextInput
      style={[styles.numberInput, small ? styles.numberInputSm : styles.numberInputWide, borderStyle]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      // Only the wide input has a ::placeholder rule; the small ones keep Chrome's default.
      placeholderTextColor={small ? colors.uaPlaceholder : colors.textMuted}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      cursorColor={colors.text}
      underlineColorAndroid="transparent"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    />
  );
}

// ─────────────────────────────────────────────────────────────
// Unit toggle (kg/lbs, cm/ft)
// ─────────────────────────────────────────────────────────────

export function UnitToggle({ options, value, onPress }) {
  return (
    <View style={styles.unitToggle}>
      {options.map(option => (
        <UnitButton key={option} label={option} active={value === option} onPress={() => onPress(option)} />
      ))}
    </View>
  );
}

function UnitButton({ label, active, onPress }) {
  const on = useTransition(active);
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ['rgba(232, 255, 71, 0)', colors.accent]),
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [colors.textMuted, colors.onAccent]),
  }));
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Animated.View style={[styles.unitBtn, boxStyle]}>
        <Animated.Text style={[styles.unitText, textStyle]}>{label}</Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

// A number input and its unit toggle side by side (.profileInputRow).
export function InputRow({ children }) {
  return <View style={styles.inputRow}>{children}</View>;
}

// The ft + in pair (.ftInRow).
export function FtInInputs({ ft, inches, error, onChangeFt, onChangeIn }) {
  return (
    <View style={styles.ftInRow}>
      <NumberInput small decimal={false} error={error} placeholder="ft" value={ft} onChangeText={onChangeFt} />
      <Text style={styles.ftInSep}>ft</Text>
      <NumberInput small decimal={false} placeholder="in" value={inches} onChangeText={onChangeIn} />
      <Text style={styles.ftInSep}>in</Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles (OnboardingPage.module.css; spans and divs inherit line-height 1.6)
// ─────────────────────────────────────────────────────────────

const COLOR_SIZE = 38;

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  label: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '700',
    fontSize: 11,
    lineHeight: lh(11),
    letterSpacing: em(0.14, 11),
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  fieldError: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: lh(12),
    marginTop: 5,
    color: colors.danger,
  },

  // Avatar colors
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorCircle: {
    width: COLOR_SIZE,
    height: COLOR_SIZE,
    borderRadius: COLOR_SIZE / 2,
    borderWidth: 2,
  },

  // Gender
  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderSlot: {
    flex: 1,
  },
  genderBtn: {
    height: 40,
    borderWidth: 1,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 13,
    letterSpacing: em(0.04, 13),
  },

  // Date
  dateInput: {
    height: FIELD_HEIGHT,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  dateText: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
  },

  // Number inputs
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  numberInput: {
    ...textReset,
    height: FIELD_HEIGHT,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radii.sm,
    color: colors.text,
    fontFamily: fonts.body,
    fontWeight: '500',
    fontSize: 16,
    paddingVertical: 0,
    textAlignVertical: 'center',
  },
  numberInputWide: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
  },
  numberInputSm: {
    width: 56,
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  ftInRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ftInSep: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 12,
    lineHeight: lh(12),
    letterSpacing: em(0.04, 12),
    color: colors.textMuted,
  },

  // Unit toggle
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    overflow: 'hidden',
    flexShrink: 0,
  },
  unitBtn: {
    height: FIELD_HEIGHT,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  unitText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '700',
    fontSize: 12,
    letterSpacing: em(0.08, 12),
    textTransform: 'uppercase',
  },
});
