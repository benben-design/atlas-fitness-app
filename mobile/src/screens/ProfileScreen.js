// mobile/src/screens/ProfileScreen.js
// ─────────────────────────────────────────────────────────────
// Profile editor, the port of client/src/pages/ProfilePage.jsx (+ ProfilePage.module.css):
// top bar (back, "My Profile", Save), avatar preview, avatar color, gender, date of birth,
// body weight (kg/lbs with conversion), height (cm or ft + in), Sign Out, Delete Account with
// a password-confirmed dialog. The logic is copied as is; only the view changed.
// The web renders this page outside AppLayout, so the tab screen below unmounts while it is
// open (useOutsideTabLayout). Android back goes back, also with the delete dialog open, as the
// web's back handler does for /profile.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BlurTargetView, BlurView } from 'expo-blur';
import { ChevronLeft } from 'lucide-react-native';
import AvatarCharacter from '../components/AvatarCharacter';
import {
  AvatarColorPicker, DateField, FieldSection, FtInInputs, GenderPills, InputRow, NumberInput, UnitToggle,
} from '../components/ProfileFields';
import { useAuth } from '../hooks/useAuth';
import { useOutsideTabLayout } from '../hooks/useOutsideTabLayout';
import { apiFetch } from '../lib/apiClient';
import { cmToFtIn, ftInToCm, toKg, displayWeight } from '../lib/units';
import { colors, durations, easings, em, fonts, lh, radii, spacing, textReset } from '../theme';

// ─────────────────────────────────────────────────────────────
// Small pieces
// ─────────────────────────────────────────────────────────────

// .spinner: 18px, 2px ring, 0.65s linear. A dark spinner, also on the dark loading row, as on
// the web.
function Spinner() {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withRepeat(withTiming(360, { duration: 650, easing: Easing.linear }), -1, false);
  }, [turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return <Animated.View style={[styles.spinner, style]} />;
}

// A 0 -> 1 pressed value with --transition-fast (150ms ease).
function usePressed() {
  const pressed = useSharedValue(0);
  const set = value => { pressed.value = withTiming(value, { duration: durations.fast, easing: easings.ease }); };
  return [pressed, { onPressIn: () => set(1), onPressOut: () => set(0) }];
}

// .backBtn: :active fills it with the accent
function BackButton({ onPress }) {
  const [pressed, handlers] = usePressed();
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(pressed.value, [0, 1], ['rgba(232, 255, 71, 0)', colors.accent]),
    borderColor: interpolateColor(pressed.value, [0, 1], [colors.border, colors.accent]),
  }));
  // The icon color eases with the fill: two icons cross-fade.
  const pressedIconStyle = useAnimatedStyle(() => ({ opacity: pressed.value }));
  return (
    <Pressable onPress={onPress} {...handlers} accessibilityRole="button" accessibilityLabel="Go back">
      <Animated.View style={[styles.backBtn, boxStyle]}>
        <ChevronLeft size={20} strokeWidth={2.2} color={colors.textMuted} />
        <Animated.View style={[styles.backIconPressed, pressedIconStyle]}>
          <ChevronLeft size={20} strokeWidth={2.2} color={colors.onAccent} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

// .saveBtn: brightness(0.9) while pressed, opacity 0.45 while disabled
function SaveButton({ saving, onPress }) {
  const [pressed, handlers] = usePressed();
  const disabled = useSharedValue(saving ? 1 : 0);
  useEffect(() => {
    disabled.value = withTiming(saving ? 1 : 0, { duration: durations.fast, easing: easings.ease });
  }, [saving, disabled]);
  const boxStyle = useAnimatedStyle(() => ({ opacity: 1 - 0.55 * disabled.value }));
  const shadeStyle = useAnimatedStyle(() => ({ opacity: 0.1 * pressed.value }));
  return (
    <Pressable
      onPress={onPress}
      disabled={saving}
      {...handlers}
      accessibilityRole="button"
      accessibilityState={{ disabled: saving }}
    >
      <Animated.View style={[styles.saveBtn, boxStyle]}>
        {saving ? <Spinner /> : <Text style={styles.saveText}>Save</Text>}
        <Animated.View style={[StyleSheet.absoluteFill, styles.pressShade, shadeStyle]} pointerEvents="none" />
      </Animated.View>
    </Pressable>
  );
}

// .signOutBtn: background rgba(255,255,255,0.09) while pressed
function SignOutButton({ onPress }) {
  const [pressed, handlers] = usePressed();
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(pressed.value, [0, 1], ['rgba(255, 255, 255, 0)', colors.whitePress]),
  }));
  return (
    <Pressable onPress={onPress} {...handlers} accessibilityRole="button">
      <Animated.View style={[styles.signOutBtn, style]}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Screen
// ─────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const { user, patchUser, signOut } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const blurTarget = useRef(null);
  useOutsideTabLayout();

  function exitProfile() {
    router.back();
  }

  const [loading,       setLoading]       = useState(true);
  const [saving,        setSaving]        = useState(false);
  const [error,         setError]         = useState(null);

  // Account deletion
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword,    setDeletePassword]    = useState('');
  const [deleting,          setDeleting]          = useState(false);
  const [deleteError,       setDeleteError]       = useState(null);

  const [avatarColor, setAvatarColor] = useState(user?.avatar_color ?? '#e8ff47');
  const [gender,      setGender]      = useState(null);
  const [dob,         setDob]         = useState('');
  const [weightVal,   setWeightVal]   = useState('');
  const [weightUnit,  setWeightUnit]  = useState(user?.weight_unit ?? 'kg');
  const [heightVal,   setHeightVal]   = useState('');
  const [heightFt,    setHeightFt]    = useState('');
  const [heightIn,    setHeightIn]    = useState('');
  const [heightUnit,  setHeightUnit]  = useState('cm');
  // The gender the server returned. Only a gender that was loaded can be cleared: after a
  // failed load the empty pills mean "unknown", not "no gender" (KNOWN_BUGS #14).
  const loadedGender = useRef(null);

  // ── Load ─────────────────────────────────────────────────────
  useEffect(() => {
    apiFetch('/api/profile')
      .then(r => r.json())
      .then(data => {
        if (!data.success) return;
        const p = data.data;
        loadedGender.current = p.gender ?? null;
        if (p.avatar_color)        setAvatarColor(p.avatar_color);
        if (p.gender)              setGender(p.gender);
        if (p.date_of_birth)       setDob(p.date_of_birth.slice(0, 10));
        if (p.weight_unit)         setWeightUnit(p.weight_unit);
        if (p.body_weight_kg != null)
          setWeightVal(String(displayWeight(p.body_weight_kg, p.weight_unit ?? 'kg')));
        if (p.height_cm != null) {
          setHeightVal(String(Math.round(p.height_cm)));
          const ftIn = cmToFtIn(p.height_cm);
          setHeightFt(String(ftIn.ft));
          setHeightIn(String(ftIn.in));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // ── Unit switches ─────────────────────────────────────────────
  function switchWeightUnit(newUnit) {
    if (newUnit === weightUnit) return;
    const n = parseFloat(weightVal);
    if (!isNaN(n)) {
      setWeightVal(
        newUnit === 'lbs'
          ? String(Math.round(n * 2.20462 * 10) / 10)
          : String(Math.round(n / 2.20462 * 10) / 10),
      );
    }
    setWeightUnit(newUnit);
  }

  function switchHeightUnit(newUnit) {
    if (newUnit === heightUnit) return;
    if (newUnit === 'ft') {
      const cm = parseFloat(heightVal);
      if (!isNaN(cm)) {
        const ftIn = cmToFtIn(cm);
        setHeightFt(String(ftIn.ft));
        setHeightIn(String(ftIn.in));
      }
    } else {
      const cm = ftInToCm(heightFt, heightIn);
      if (cm) setHeightVal(String(Math.round(cm)));
    }
    setHeightUnit(newUnit);
  }

  // ── Save ──────────────────────────────────────────────────────
  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      // Fixed in RN only (KNOWN_BUGS #14): a cleared gender is sent as null (the server
      // accepts it), so it stays cleared. The web never sends it and keeps the old value.
      const clearGender = !gender && loadedGender.current != null;
      const body = { avatar_color: avatarColor, weight_unit: weightUnit };
      if (gender)      body.gender        = gender;
      if (clearGender) body.gender        = null;
      if (dob)         body.date_of_birth = dob;

      const heightCm = heightUnit === 'ft'
        ? ftInToCm(heightFt, heightIn)
        : parseFloat(heightVal) || null;
      if (heightCm && heightCm >= 50 && heightCm <= 300) body.height_cm = heightCm;

      const weightKg = weightVal ? toKg(weightVal, weightUnit, 1) : null;   // DECIMAL(5,1): the web's 0.1 kg (KNOWN_BUGS #28)
      if (weightKg != null && weightKg >= 0 && weightKg <= 600) body.body_weight_kg = weightKg;

      const res  = await apiFetch('/api/profile', {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        patchUser({
          avatar_color: avatarColor,
          weight_unit:  weightUnit,
          gender:       clearGender ? null : (gender ?? user?.gender),
        });
        exitProfile();
      } else {
        setError(data.error ?? 'Failed to save');
      }
    } catch {
      setError('Failed to save');
    } finally {
      setSaving(false);
    }
  }

  // navigate('/signin') follows from the guard once the user is cleared.
  async function handleSignOut() {
    await signOut();
  }

  function openDeleteConfirm() {
    setDeletePassword('');
    setDeleteError(null);
    setShowDeleteConfirm(true);
  }

  async function handleDeleteAccount() {
    if (!deletePassword || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res  = await apiFetch('/api/auth/account', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ password: deletePassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not delete account.');
      await signOut();
    } catch (err) {
      setDeleteError(err.message ?? 'Could not delete account.');
      setDeleting(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────
  return (
    <View style={styles.page}>
      <BlurTargetView
        ref={blurTarget}
        style={styles.fill}
        importantForAccessibility={showDeleteConfirm ? 'no-hide-descendants' : 'auto'}
      >

        {/* ── Top bar ── */}
        <View style={[styles.topBar, { paddingTop: 14 + insets.top }]}>
          <BackButton onPress={exitProfile} />
          <Text style={styles.pageTitle} accessibilityRole="header">My Profile</Text>
          <SaveButton saving={saving} onPress={handleSave} />
        </View>

        {/* ── Scrollable body ── */}
        <KeyboardAwareScrollView
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.body, { paddingBottom: spacing.xl + insets.bottom }]}
        >
          {loading ? (
            <View style={styles.loadingRow}><Spinner /></View>
          ) : (
            <>
              {/* Avatar preview */}
              <View style={styles.avatarPreviewRow}>
                <AvatarCharacter gender={gender} color={avatarColor} size={72} username={user?.username ?? ''} />
                <View style={styles.avatarInfo}>
                  <View style={styles.avatarNameRow}>
                    <Text style={styles.avatarUsername} numberOfLines={1}>{user?.username ?? user?.email}</Text>
                    {/* Capability badge: true for complimentary grants too */}
                    {user?.is_pro_effective ? <Text style={styles.proBadge}>PRO</Text> : null}
                  </View>
                  <Text style={styles.avatarSub}>
                    {gender ? gender.charAt(0).toUpperCase() + gender.slice(1) : 'No gender set'}
                  </Text>
                </View>
              </View>

              {/* Avatar colour */}
              <FieldSection label="Avatar Colour" variant="profile">
                <AvatarColorPicker
                  variant="profile"
                  value={avatarColor}
                  onChange={setAvatarColor}
                  labelFor={c => `Color ${c}`}
                />
              </FieldSection>

              {/* Gender */}
              <FieldSection label="Gender" variant="profile">
                <GenderPills
                  variant="profile"
                  value={gender}
                  onPress={g => setGender(prev => prev === g ? null : g)}
                />
              </FieldSection>

              {/* Date of birth */}
              <FieldSection label="Date of Birth" variant="profile">
                <DateField variant="profile" value={dob} onChange={setDob} />
              </FieldSection>

              {/* Body weight */}
              <FieldSection label="Body Weight" variant="profile">
                <InputRow>
                  <NumberInput variant="profile" placeholder={'\u2014'} value={weightVal} onChangeText={setWeightVal} />
                  <UnitToggle variant="profile" options={['kg', 'lbs']} value={weightUnit} onPress={switchWeightUnit} />
                </InputRow>
              </FieldSection>

              {/* Height */}
              <FieldSection label="Height" variant="profile">
                <InputRow>
                  {heightUnit === 'cm' ? (
                    <NumberInput variant="profile" placeholder={'\u2014'} value={heightVal} onChangeText={setHeightVal} />
                  ) : (
                    <FtInInputs
                      variant="profile"
                      ft={heightFt}
                      inches={heightIn}
                      onChangeFt={setHeightFt}
                      onChangeIn={setHeightIn}
                    />
                  )}
                  <UnitToggle variant="profile" options={['cm', 'ft']} value={heightUnit} onPress={switchHeightUnit} />
                </InputRow>
              </FieldSection>

              {error ? <Text style={styles.errorMsg}>{error}</Text> : null}

              {/* Sign out */}
              <SignOutButton onPress={handleSignOut} />

              {/* Delete account: subtle, destructive */}
              <Pressable onPress={openDeleteConfirm} style={styles.deleteAccountLink} accessibilityRole="button">
                <Text style={styles.deleteAccountText}>Delete Account</Text>
              </Pressable>
            </>
          )}
        </KeyboardAwareScrollView>
      </BlurTargetView>

      {/* ── Delete account confirmation ── */}
      {showDeleteConfirm && (
        <DeleteDialog
          blurTarget={blurTarget}
          password={deletePassword}
          onChangePassword={setDeletePassword}
          deleting={deleting}
          error={deleteError}
          onConfirm={handleDeleteAccount}
          onClose={() => setShowDeleteConfirm(false)}
        />
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Delete dialog. The backdrop closes it, except while deleting. No entry animation on the web.
// ─────────────────────────────────────────────────────────────

function DeleteDialog({ blurTarget, password, onChangePassword, deleting, error, onConfirm, onClose }) {
  const [focused, setFocused] = useState(false);
  const canConfirm = Boolean(password) && !deleting;
  const confirmOpacity = useSharedValue(canConfirm ? 1 : 0.5);
  useEffect(() => {
    confirmOpacity.value = withTiming(canConfirm ? 1 : 0.5, { duration: durations.fast, easing: easings.ease });
  }, [canConfirm, confirmOpacity]);
  const confirmStyle = useAnimatedStyle(() => ({ opacity: confirmOpacity.value }));

  return (
    <View style={styles.deleteOverlay} accessibilityViewIsModal>
      {/* backdrop-filter: blur(4px) under the dim layer */}
      <BlurView
        blurTarget={blurTarget}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={16}
        tint="dark"
        style={StyleSheet.absoluteFill}
      />
      <Pressable
        style={[StyleSheet.absoluteFill, styles.deleteDim]}
        onPress={deleting ? undefined : onClose}
        accessible={false}
      />

      {/* The avoiding view only adds the keyboard's height; the web's 24px padding sits on the
          inner view, so it holds on both sides with or without the keyboard. */}
      <KeyboardAvoidingView behavior="padding" style={styles.fill} pointerEvents="box-none">
        <View style={styles.deleteCenter} pointerEvents="box-none">
        <View style={styles.deleteModal}>
          <Text style={styles.deleteTitle} accessibilityRole="header">Delete account?</Text>
          <Text style={styles.deleteText}>
            {'This permanently erases your account and all your data \u2014 workouts, routines, progress, and history. This cannot be undone.'}
          </Text>
          <TextInput
            style={[styles.deleteInput, focused && styles.deleteInputFocus]}
            placeholder="Enter your password to confirm"
            placeholderTextColor={colors.uaPlaceholder}
            value={password}
            onChangeText={onChangePassword}
            secureTextEntry
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            cursorColor={colors.text}
            underlineColorAndroid="transparent"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
          {error ? <Text style={styles.deleteErrorMsg}>{error}</Text> : null}
          <Pressable
            onPress={onConfirm}
            disabled={!canConfirm}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canConfirm }}
          >
            <Animated.View style={[styles.deleteConfirmBtn, confirmStyle]}>
              {deleting ? <Spinner /> : <Text style={styles.deleteConfirmText}>Permanently Delete</Text>}
            </Animated.View>
          </Pressable>
          <Pressable onPress={onClose} disabled={deleting} style={styles.deleteCancelBtn} accessibilityRole="button">
            <Text style={styles.deleteCancelText}>Cancel</Text>
          </Pressable>
        </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles (ProfilePage.module.css; rem = 16px; text inherits line-height 1.6 unless set;
// <h1>/<h2> are Bebas Neue in synthetic bold, and <h2> keeps the global line-height 1.1).
// Text in a <button> or <input> without its own font-family uses the system font.
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  fill: {
    flex: 1,
  },

  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.lg,
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    zIndex: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIconPressed: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    ...textReset,
    flex: 1,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 20,
    lineHeight: 20,
    letterSpacing: em(0.06, 20),
    color: colors.accent,
  },
  saveBtn: {
    height: 38,
    paddingHorizontal: 20,
    backgroundColor: colors.accent,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  saveText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: em(0.08, 15),
    color: colors.onAccent,
  },
  pressShade: {
    backgroundColor: colors.black,       // brightness(0.9) = a 10% black layer
  },

  // Body
  body: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  loadingRow: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  spinner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.spinnerTrack,
    borderTopColor: colors.onAccent,
  },

  // Avatar preview
  avatarPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
  },
  avatarInfo: {
    flexShrink: 1,
    minWidth: 0,
    gap: 4,
  },
  avatarNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  avatarUsername: {
    ...textReset,
    flexShrink: 1,
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: lh(20),
    letterSpacing: em(0.04, 20),
    color: colors.text,
  },
  proBadge: {
    ...textReset,
    flexShrink: 0,
    paddingVertical: 4,
    paddingHorizontal: 11,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorderPro,
    borderRadius: 100,
    overflow: 'hidden',
    color: colors.accent,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11.2,                      // 0.7rem
    lineHeight: 11.2,
    letterSpacing: em(0.1, 11.2),
  },
  avatarSub: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    lineHeight: lh(11),
    letterSpacing: em(0.08, 11),
    textTransform: 'uppercase',
    color: colors.textMuted,
  },

  // Error
  errorMsg: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 12.8,                      // 0.8rem
    lineHeight: lh(12.8),
    color: colors.dangerSoft,
    textAlign: 'center',
  },

  // Sign out
  signOutBtn: {
    height: 46,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.whiteLine,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: em(0.08, 15),
    color: colors.text,
  },

  // Delete account link
  deleteAccountLink: {
    height: 46,
    marginTop: spacing.xs,               // margin-top: var(--space-xs), on top of the body's gap
    borderWidth: 1,
    borderColor: colors.dangerLine,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteAccountText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: em(0.08, 15),
    color: colors.dangerText,
  },

  // Delete dialog
  deleteOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 1000,
  },
  deleteDim: {
    backgroundColor: colors.overlayDim,
  },
  deleteCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  deleteModal: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.whiteHairline,
    borderRadius: radii.md,
    padding: spacing.lg,
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
  },
  deleteTitle: {
    ...textReset,
    marginBottom: 8,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 22,
    lineHeight: lh(22, 1.1),
    letterSpacing: em(0.04, 22),
    color: colors.dangerSoft,
  },
  deleteText: {
    ...textReset,
    marginBottom: spacing.md,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: lh(13.5, 1.5),
    color: colors.textMuted,
  },
  deleteInput: {
    ...textReset,
    height: 44,
    paddingHorizontal: 14,
    paddingVertical: 0,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.whiteInputLine,
    borderRadius: radii.sm,
    color: colors.text,
    fontSize: 15,
    marginBottom: spacing.md,
  },
  deleteInputFocus: {
    borderColor: colors.dangerFocus,
  },
  deleteErrorMsg: {
    ...textReset,
    marginTop: -6,
    marginBottom: 12,
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: lh(12.5),
    color: colors.dangerLight,
  },
  deleteConfirmBtn: {
    height: 46,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteConfirmText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: em(0.08, 15),
    color: colors.onAccent,
  },
  deleteCancelBtn: {
    height: 44,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteCancelText: {
    ...textReset,
    fontSize: 14,
    color: colors.textMuted,
  },
});
