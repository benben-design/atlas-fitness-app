// mobile/src/screens/AuthScreen.js
// ─────────────────────────────────────────────────────────────
// Sign in / sign up, the port of client/src/pages/AuthPage.jsx (+ AuthPage.module.css). One
// screen with two modes: toggling clears every field and error, and the sign-up-only fields
// (username, confirm password) slide open and closed. On success the root guards route the
// user on (Home, or onboarding for a new account).
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Keyframe, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming,
} from 'react-native-reanimated';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../hooks/useAuth';
import { useMinimizeOnBack } from '../hooks/useMinimizeOnBack';
import { clearOf, gradientPoints } from '../lib/cssGradient';
import { colors, durations, easings, em, fonts, lh, textReset } from '../theme';

const LOGO = require('../../assets/images/circle-logo.png');
const PLACEHOLDER = 'rgba(136, 136, 170, 0.5)';
const COLLAPSED = 0;
const EXPANDED = 115;   // .confirmWrapVisible max-height

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

// .errorMsg fadeIn: 150ms ease, from 4px above
const errorEntering = new Keyframe({
  0:   { opacity: 0, transform: [{ translateY: -4 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: easings.ease },
}).duration(150);

// ─────────────────────────────────────────────────────────────
// AuthScreen
// ─────────────────────────────────────────────────────────────

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const insets = useSafeAreaInsets();
  useMinimizeOnBack();

  const [mode, setMode]         = useState('signin');
  const [username, setUsername] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [errors, setErrors]     = useState({});
  const [loading, setLoading]   = useState(false);

  const usernameRef = useRef(null);
  const emailRef    = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef  = useRef(null);

  const isSignUp = mode === 'signup';

  // ── Mode toggle: clears all fields and errors ──────────────
  function handleToggle() {
    setMode(isSignUp ? 'signin' : 'signup');
    setUsername('');
    setEmail('');
    setPassword('');
    setConfirm('');
    setErrors({});
  }

  // ── Client-side validation ─────────────────────────────────
  function validate() {
    const next = {};

    if (isSignUp && (!username || username.trim().length < 2)) {
      next.username = 'Username must be at least 2 characters.';
    }

    if (!email || !email.includes('@')) {
      next.email = 'Enter a valid email address.';
    }

    if (!password || password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }

    if (isSignUp && confirm !== password) {
      next.confirm = 'Passwords do not match.';
    }

    return next;
  }

  // ── Submit ─────────────────────────────────────────────────
  async function handleSubmit() {
    if (loading) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    const { error } = isSignUp
      ? await signUp(email, password, username)
      : await signIn(email, password);

    setLoading(false);

    if (error) setErrors({ server: error.message });
  }

  // ── Card entrance: fadeUp 0.6s, 520ms delay (the CSS shorthand's second time) ──
  const appear = useSharedValue(0);
  useEffect(() => {
    appear.value = withDelay(durations.slow, withTiming(1, { duration: 600, easing: easings.slow }));
  }, [appear]);
  const cardStyle = useAnimatedStyle(() => ({
    opacity: appear.value,
    transform: [{ translateY: (1 - appear.value) * 18 }],
  }));

  // The keyboard's action key moves through the visible fields like Chrome's "Next", and
  // the last field submits ("Go"), as an implicit form submission does on the web.
  const next = ref => () => ref.current?.focus();

  return (
    <View style={styles.page}>
      {/* Ghosted giant "AT" and the top accent line (.page::before / ::after) */}
      <View style={styles.ghostWrap} pointerEvents="none">
        <Text style={styles.ghost}>AT</Text>
      </View>
      <LinearGradient
        colors={[clearOf(232, 255, 71), 'rgba(232, 255, 71, 0.4)', clearOf(232, 255, 71)]}
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.topLine}
        pointerEvents="none"
      />

      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 },
        ]}
      >
        <Animated.View style={[styles.card, cardStyle]}>

          {/* Logo */}
          <View style={styles.logoWrap}>
            <View style={styles.logoBox}>
              <View style={styles.logoGlow} />
              <Image source={LOGO} style={styles.logo} />
            </View>
            <Text style={styles.tagline}>Train smarter. See the difference.</Text>
          </View>

          {/* Form */}
          <View style={styles.form}>

            {/* Username: sign up only */}
            <Collapsible open={isSignUp}>
              <Field
                label="Username"
                error={errors.username}
                inputRef={usernameRef}
                placeholder="How should we call you?"
                value={username}
                onChangeText={setUsername}
                autoComplete="username"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={next(emailRef)}
              />
            </Collapsible>

            <Field
              label="Email"
              error={errors.email}
              inputRef={emailRef}
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={next(passwordRef)}
            />

            <Field
              label="Password"
              error={errors.password}
              inputRef={passwordRef}
              placeholder="At least 6 characters"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              returnKeyType={isSignUp ? 'next' : 'go'}
              submitBehavior={isSignUp ? 'submit' : 'blurAndSubmit'}
              onSubmitEditing={isSignUp ? next(confirmRef) : handleSubmit}
            />

            {/* Confirm password: slides in and out */}
            <Collapsible open={isSignUp}>
              <Field
                label="Confirm Password"
                error={errors.confirm}
                inputRef={confirmRef}
                placeholder="Repeat your password"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                returnKeyType="go"
                submitBehavior="blurAndSubmit"
                onSubmitEditing={handleSubmit}
              />
            </Collapsible>

            {/* Server-level error */}
            {errors.server && <ErrorMsg text={errors.server} />}

            <SubmitButton
              label={loading ? 'Please wait…' : isSignUp ? 'Sign Up' : 'Sign In'}
              loading={loading}
              onPress={handleSubmit}
            />
          </View>

          {/* Toggle */}
          <Text style={styles.toggle}>
            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
            <Text style={styles.toggleLink} onPress={handleToggle} suppressHighlighting>
              {isSignUp ? 'Sign in' : 'Sign up'}
            </Text>
          </Text>

        </Animated.View>
      </KeyboardAwareScrollView>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Field: label, bottom-border input, inline error
// ─────────────────────────────────────────────────────────────

function Field({ label, error, inputRef, ...inputProps }) {
  // border-color transition: 150ms ease to the accent on focus; an error always wins. The
  // error color lives in the animated style, which would otherwise override a static one.
  const focus = useSharedValue(0);
  const hasError = Boolean(error);
  const borderStyle = useAnimatedStyle(() => ({
    borderBottomColor: hasError
      ? colors.danger
      : interpolateColor(focus.value, [0, 1], [colors.border, colors.accent]),
  }));

  // The web draws the placeholder at 14px (::placeholder) and typed text at 15px. A TextInput
  // has one font size, so it is 14 while the field is empty, which is exactly while the
  // placeholder shows.
  const empty = !inputProps.value;

  return (
    <View style={styles.field}>
      <Text style={styles.label} onPress={() => inputRef.current?.focus()} suppressHighlighting>
        {label}
      </Text>
      <AnimatedTextInput
        ref={inputRef}
        style={[styles.input, empty && styles.inputEmpty, borderStyle]}
        placeholderTextColor={PLACEHOLDER}
        cursorColor={colors.text}
        underlineColorAndroid="transparent"
        onFocus={() => { focus.value = withTiming(1, { duration: durations.fast, easing: easings.ease }); }}
        onBlur={() => { focus.value = withTiming(0, { duration: durations.fast, easing: easings.ease }); }}
        {...inputProps}
      />
      {error && <ErrorMsg text={error} />}
    </View>
  );
}

function ErrorMsg({ text }) {
  return <Animated.Text entering={errorEntering} style={styles.errorMsg}>{text}</Animated.Text>;
}

// The sign-up-only wrappers: overflow hidden, max-height 0 <-> 115 over 260ms ease. Collapsed,
// they still take part in the form's gap, exactly like the zero-height divs on the web.
function Collapsible({ open, children }) {
  const height = useSharedValue(open ? EXPANDED : COLLAPSED);
  useEffect(() => {
    height.value = withTiming(open ? EXPANDED : COLLAPSED, { duration: 260, easing: easings.ease });
  }, [open, height]);
  const style = useAnimatedStyle(() => ({ maxHeight: height.value }));

  return (
    <Animated.View
      style={[styles.collapse, style]}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      pointerEvents={open ? 'auto' : 'none'}
    >
      {children}
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────
// Submit button: lime, gloss, press scale, pulsing while disabled
// ─────────────────────────────────────────────────────────────

function SubmitButton({ label, loading, onPress }) {
  const [size, setSize] = useState(null);
  const press = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    // :disabled pulse: opacity 0.6 -> 1 -> 0.6, 1.1s ease, infinite
    pulse.value = loading
      ? withRepeat(withTiming(1, { duration: 550, easing: easings.ease }), -1, true)
      : 0;
  }, [loading, pulse]);

  const style = useAnimatedStyle(() => ({
    opacity: loading ? 0.6 + 0.4 * pulse.value : 1,
    transform: [{ scale: 1 - 0.02 * press.value }],
  }));

  const gloss = size && gradientPoints(135, size.width, size.height);
  const setPressed = value => { press.value = withTiming(value, { duration: durations.fast, easing: easings.ease }); };

  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      onPressIn={() => setPressed(1)}
      onPressOut={() => setPressed(0)}
      onLayout={e => setSize(e.nativeEvent.layout)}
    >
      <Animated.View style={[styles.button, style]}>
        {gloss && (
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.15)', clearOf(255, 255, 255)]}
            locations={[0, 0.55]}
            start={gloss.start}
            end={gloss.end}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}
        <Text style={styles.buttonText}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles (AuthPage.module.css, phone width: the 480px media rule applies)
// ─────────────────────────────────────────────────────────────

const LOGO_SIZE = 110;
const GHOST_SIZE = 240;   // clamp(240px, 38vw, 520px) on a phone

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
  ghostWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: GHOST_SIZE,
    lineHeight: GHOST_SIZE * 0.85,
    letterSpacing: em(-0.02, GHOST_SIZE),
    color: 'rgba(232, 255, 71, 0.028)',
  },
  topLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    paddingHorizontal: 24,
  },

  // Logo block. The web's margin-bottom: 8px collapses into the form's margin-top: 32px (the
  // card is a block container), so it adds nothing; Yoga does not collapse margins.
  logoWrap: {
    alignItems: 'center',
    gap: 16,
  },
  logoBox:  { width: LOGO_SIZE, height: LOGO_SIZE },
  logo:     { width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: LOGO_SIZE / 2 },
  logoGlow: {
    ...StyleSheet.absoluteFill,
    borderRadius: LOGO_SIZE / 2,
    boxShadow: '0 0 22px rgba(232, 255, 71, 0.4)',
  },
  tagline: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: lh(12),
    letterSpacing: em(0.1, 12),
    color: colors.textMuted,
    textAlign: 'center',
    textTransform: 'uppercase',
  },

  // Form
  form: {
    marginTop: 32,
    gap: 20,
  },
  field: {
    gap: 8,
  },
  label: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '700',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.14, 10),
    textTransform: 'uppercase',
    color: colors.textMuted,
    alignSelf: 'flex-start',
  },
  input: {
    ...textReset,
    height: 48,
    borderRadius: 0,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 15,
    paddingHorizontal: 2,
    paddingVertical: 0,
  },
  inputEmpty: {
    fontSize: 14,
  },
  errorMsg: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: lh(12),
    marginVertical: 2,
    color: colors.danger,
  },
  collapse: {
    overflow: 'hidden',
  },

  // Submit button
  button: {
    height: 54,
    marginTop: 24,
    borderRadius: 6,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  buttonText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 18,
    letterSpacing: em(0.12, 18),
    textTransform: 'uppercase',
    color: colors.onAccent,
  },

  // Toggle link
  toggle: {
    ...textReset,
    marginTop: 28,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: lh(13),
    color: colors.textMuted,
    textAlign: 'center',
  },
  toggleLink: {
    fontFamily: fonts.body,
    fontWeight: '600',
    color: colors.accent,
  },
});
