// mobile/src/components/ProfileFields.js
// ─────────────────────────────────────────────────────────────
// The profile fields shared by onboarding and the Profile page: section with label and error,
// avatar color circles, gender pills, date of birth, number input, unit toggle (kg/lbs,
// cm/ft), ft + in pair. They are controlled: the screen owns the values and the conversions,
// as on the web.
// The two web pages style them differently, so every field takes a `variant`:
//   'onboarding' (default)  client/src/pages/OnboardingPage.module.css (.profile* rules)
//   'profile'               client/src/pages/ProfilePage.module.css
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
const TRANSITION = 150;   // `0.15s` / --transition-fast (150ms), CSS default easing: ease

// Per-variant values that the animated styles need (colors and ring sizes).
const LOOK = {
  onboarding: {
    fieldBg:       colors.surface,
    focusBorder:   colors.accentFocus,
    pillActiveBg:  colors.accentTint,
    unitActiveBg:  colors.accent,
    unitActiveText: colors.onAccent,
    ringWidth:     3,
    ringAlpha:     0.25,
  },
  profile: {
    fieldBg:       colors.surface2,
    focusBorder:   colors.accent,
    pillActiveBg:  colors.accentTintProfile,
    unitActiveBg:  colors.accentTintUnit,
    unitActiveText: colors.accent,
    ringWidth:     2,
    ringAlpha:     0.4,
  },
};

// A 0 -> 1 value that follows `on` with the fields' 150ms ease transition.
function useTransition(on) {
  const value = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    value.value = withTiming(on ? 1 : 0, { duration: TRANSITION, easing: easings.ease });
  }, [on, value]);
  return value;
}

// Border of an input: the focus color while focused; an error always wins
// (`.profileInputError` is !important). Both ease over the same 150ms.
function useFieldBorder(focused, hasError, focusColor) {
  const focus = useTransition(focused);
  const error = useTransition(hasError);
  return useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      error.value,
      [0, 1],
      [interpolateColor(focus.value, [0, 1], [colors.border, focusColor]), colors.danger],
    ),
  }));
}

// ─────────────────────────────────────────────────────────────
// Section: label, content, error
// ─────────────────────────────────────────────────────────────

export function FieldSection({ label, error, variant = 'onboarding', children }) {
  return (
    <View style={styles.section}>
      {label != null && <Text style={variant === 'profile' ? styles.labelProfile : styles.label}>{label}</Text>}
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

export function AvatarColorPicker({ value, onChange, variant = 'onboarding', labelFor = c => c }) {
  return (
    <View style={styles.colorGrid}>
      {AVATAR_COLORS.map(c => (
        <ColorCircle
          key={c}
          color={c}
          active={value === c}
          look={LOOK[variant]}
          label={labelFor(c)}
          onPress={() => onChange(c)}
        />
      ))}
    </View>
  );
}

function ColorCircle({ color, active, look, label, onPress }) {
  const on = useTransition(active);
  const { ringWidth, ringAlpha } = look;
  // Border, ring and scale all ease over 150ms. The ring (box-shadow 0 0 0 Npx, no blur) is a
  // bordered view just outside the circle: Reanimated gives an animated boxShadow at least
  // 1px of blur on Android, which would soften it.
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.1 * on.value }] }));
  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], ['rgba(255, 255, 255, 0)', colors.white]),
  }));
  // interpolateColor, not a template string: near 0 the eased value prints in exponent form
  // (3.55e-16), which Reanimated rejects as a color.
  const ringOn = `rgba(255, 255, 255, ${ringAlpha})`;
  const ringStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], ['rgba(255, 255, 255, 0)', ringOn]),
  }));
  const ringBox = {
    top:          -ringWidth,
    left:         -ringWidth,
    width:        COLOR_SIZE + 2 * ringWidth,
    height:       COLOR_SIZE + 2 * ringWidth,
    borderRadius: COLOR_SIZE / 2 + ringWidth,
    borderWidth:  ringWidth,
  };
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} accessibilityRole="button">
      <Animated.View style={scaleStyle}>
        <Animated.View style={[styles.colorCircle, { backgroundColor: color }, borderStyle]} />
        <Animated.View style={[styles.colorRing, ringBox, ringStyle]} pointerEvents="none" />
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Gender pills (tapping the selected one clears it; the screen decides)
// ─────────────────────────────────────────────────────────────

export function GenderPills({ value, error, onPress, variant = 'onboarding' }) {
  return (
    <View style={styles.genderRow}>
      {GENDERS.map(g => (
        <GenderPill
          key={g.value}
          label={g.label}
          active={value === g.value}
          error={Boolean(error)}
          look={LOOK[variant]}
          textStyle={variant === 'profile' ? styles.pillTextProfile : styles.genderText}
          onPress={() => onPress(g.value)}
        />
      ))}
    </View>
  );
}

function GenderPill({ label, active, error, look, textStyle, onPress }) {
  const on = useTransition(active);
  const failed = useTransition(error);
  const { fieldBg, pillActiveBg } = look;
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [fieldBg, pillActiveBg]),
    borderColor: interpolateColor(
      failed.value,
      [0, 1],
      [interpolateColor(on.value, [0, 1], [colors.border, colors.accent]), colors.dangerFaint],
    ),
  }));
  const colorStyle = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [colors.textMuted, colors.accent]),
  }));
  return (
    <Pressable style={styles.genderSlot} onPress={onPress} accessibilityRole="button">
      <Animated.View style={[styles.genderBtn, boxStyle]}>
        <Animated.Text style={[textStyle, colorStyle]}>{label}</Animated.Text>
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
const MIN_DOB = new Date(1900, 0, 1, 12);

export function DateField({ value, error, onChange, variant = 'onboarding' }) {
  const [open, setOpen] = useState(false);
  const look = LOOK[variant];
  const borderStyle = useFieldBorder(open, Boolean(error), look.focusBorder);

  function openPicker() {
    setOpen(true);
    DateTimePickerAndroid.open({
      mode:          'date',
      value:         value ? fromDateString(value) : new Date(),
      // Always pass a minimum: with only maximumDate set, the native picker clamps every
      // date before 1970-01-01 up to it (its missing minimum defaults to timestamp 0).
      // 1900-01-01 matches the picker's own default lower bound.
      minimumDate:   MIN_DOB,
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
      <Animated.View style={[styles.dateInput, { backgroundColor: look.fieldBg }, borderStyle]}>
        <Text style={variant === 'profile' ? styles.dateTextProfile : styles.dateText}>
          {value ? dateFormat.format(fromDateString(value)) : ''}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Number input (.profileNumberInput / .numberInput, or the small ft / in one with `small`)
// ─────────────────────────────────────────────────────────────

export function NumberInput({
  small = false, error = false, decimal = true, value, onChangeText, placeholder, variant = 'onboarding',
}) {
  const [focused, setFocused] = useState(false);
  const look = LOOK[variant];
  const borderStyle = useFieldBorder(focused, error, look.focusBorder);

  let textStyle, placeholderColor;
  if (variant === 'profile') {
    // Bebas Neue digits. Only the wide input has a ::placeholder rule (DM Sans 14px, muted at
    // half opacity); a TextInput has one font, so the placeholder look applies while empty.
    textStyle = small ? styles.numberProfileSm : value ? styles.numberProfile : styles.numberProfileEmpty;
    placeholderColor = small ? colors.uaPlaceholder : colors.textMutedHalf;
  } else {
    textStyle = styles.numberOnboarding;
    // Only the wide input has a ::placeholder rule; the small ones keep Chrome's default.
    placeholderColor = small ? colors.uaPlaceholder : colors.textMuted;
  }
  const sizeStyle = small
    ? (variant === 'profile' ? styles.numberInputSmProfile : styles.numberInputSm)
    : styles.numberInputWide;

  return (
    <AnimatedTextInput
      style={[styles.numberInput, { backgroundColor: look.fieldBg }, textStyle, sizeStyle, borderStyle]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={placeholderColor}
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

export function UnitToggle({ options, value, onPress, variant = 'onboarding' }) {
  const look = LOOK[variant];
  return (
    <View style={[styles.unitToggle, { backgroundColor: look.fieldBg }]}>
      {options.map(option => (
        <UnitButton
          key={option}
          label={option}
          active={value === option}
          look={look}
          boxStyle={variant === 'profile' ? styles.unitBtnProfile : styles.unitBtn}
          onPress={() => onPress(option)}
        />
      ))}
    </View>
  );
}

function UnitButton({ label, active, look, boxStyle, onPress }) {
  const on = useTransition(active);
  const { unitActiveBg, unitActiveText } = look;
  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ['rgba(232, 255, 71, 0)', unitActiveBg]),
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [colors.textMuted, unitActiveText]),
  }));
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Animated.View style={[boxStyle, bgStyle]}>
        <Animated.Text style={[styles.unitText, textStyle]}>{label}</Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

// A number input and its unit toggle side by side (.profileInputRow / .inputRow).
export function InputRow({ children }) {
  return <View style={styles.inputRow}>{children}</View>;
}

// The ft + in pair (.ftInRow). Onboarding labels them "ft" / "in"; Profile uses the prime and
// double prime marks.
export function FtInInputs({ ft, inches, error, onChangeFt, onChangeIn, variant = 'onboarding' }) {
  const profile = variant === 'profile';
  const sep = profile ? styles.ftInSepProfile : styles.ftInSep;
  return (
    <View style={styles.ftInRow}>
      <NumberInput small decimal={false} variant={variant} error={error} placeholder="ft" value={ft} onChangeText={onChangeFt} />
      <Text style={sep}>{profile ? '′' : 'ft'}</Text>
      <NumberInput small decimal={false} variant={variant} placeholder="in" value={inches} onChangeText={onChangeIn} />
      <Text style={sep}>{profile ? '″' : 'in'}</Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles. Onboarding: OnboardingPage.module.css; spans and divs inherit line-height 1.6.
// Profile: ProfilePage.module.css (rem = 16px).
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
  labelProfile: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '700',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.14, 10),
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
  colorRing: {
    position: 'absolute',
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
  pillTextProfile: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 12.48,                     // 0.78rem
    letterSpacing: em(0.06, 12.48),
  },

  // Date
  dateInput: {
    height: FIELD_HEIGHT,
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
  dateTextProfile: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14.08,                     // 0.88rem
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
    borderWidth: 1,
    borderRadius: radii.sm,
    color: colors.text,
    paddingVertical: 0,
    textAlignVertical: 'center',
  },
  numberOnboarding: {
    fontFamily: fonts.body,
    fontWeight: '500',
    fontSize: 16,
  },
  numberProfile: {
    fontFamily: fonts.display,
    fontSize: 18,
    letterSpacing: em(0.04, 18),
  },
  numberProfileEmpty: {
    fontFamily: fonts.body,
    fontSize: 14,
    letterSpacing: em(0.04, 18),         // inherited from the input as a computed length
  },
  numberProfileSm: {
    fontFamily: fonts.display,
    fontSize: 17,
    letterSpacing: em(0.04, 17),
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
  numberInputSmProfile: {
    width: 64,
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
  ftInSepProfile: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 18,
    lineHeight: 18,
    color: colors.textMuted,
  },

  // Unit toggle
  unitToggle: {
    flexDirection: 'row',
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
  unitBtnProfile: {
    height: FIELD_HEIGHT,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  unitText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '700',
    fontSize: 12,                        // onboarding 12px, profile 0.75rem
    letterSpacing: em(0.08, 12),
    textTransform: 'uppercase',
  },
});
