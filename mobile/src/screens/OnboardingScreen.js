// mobile/src/screens/OnboardingScreen.js
// ─────────────────────────────────────────────────────────────
// First-time user wizard, the port of client/src/pages/OnboardingPage.jsx (+ its CSS module,
// phone rules). Welcome -> birthday (under-14 advisory gate) -> goal -> experience ->
// equipment -> profile -> generate. The step logic is copied as is; only the view changed.
//
// Finishing (fixed in RN only, KNOWN_BUGS #13): the wait runs on the "generating" step, then
// the screen asks for My Workouts (with { newPlan: true }) or Home past the AppStart rule, and
// only then flips the route guard with markOnboardingComplete() (app/onboarding.js sends the
// user on). The web flips the guard first, so it shows Home and never the banner.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, Keyframe, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurTargetView, BlurView } from 'expo-blur';
import PressableScale from '../components/PressableScale';
import {
  AvatarColorPicker, DateField, FieldSection, FtInInputs, GenderPills, InputRow, NumberInput, UnitToggle,
} from '../components/ProfileFields';
import { EQUIPMENT, EXPERIENCE, GOALS, PLAN_CONFIGS, PROGRESS_STEPS } from '../data/onboarding';
import { useAuth } from '../hooks/useAuth';
import { MIN_RECOMMENDED_AGE, ageFromDob } from '../lib/age';
import { apiFetch } from '../lib/apiClient';
import { requestTab } from '../lib/tabRequest';
import { ftInToCm } from '../lib/units';
import { colors, easings, em, fonts, lh, radii, shadows, spacing, textReset } from '../theme';

// stepIn: 300ms cubic-bezier(0.16, 1, 0.3, 1), from 18px below (the gate card: 320ms)
const stepIn = duration => new Keyframe({
  0:   { opacity: 0, transform: [{ translateY: 18 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: easings.slow },
}).duration(duration);
const contentEntering = stepIn(300);
const gateCardEntering = stepIn(320);

// gateFade: 200ms ease
const gateEntering = new Keyframe({
  0:   { opacity: 0 },
  100: { opacity: 1, easing: easings.ease },
}).duration(200);

// ─────────────────────────────────────────────────────────────
// Shared choice step (goal / experience / equipment)
// ─────────────────────────────────────────────────────────────

function ChoiceStep({ eyebrow, heading, options, field, nextStep, flash, onChoose }) {
  return (
    <View style={styles.step}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.heading} accessibilityRole="header">{heading}</Text>
      <View style={styles.cards}>
        {options.map(opt => (
          <ChoiceCard
            key={opt.value}
            option={opt}
            flashing={flash === opt.value}
            onPress={() => onChoose(field, opt.value, nextStep)}
          />
        ))}
      </View>
    </View>
  );
}

// .card / .cardFlash: border and background ease over 120ms; the 1px outer ring is instant.
function ChoiceCard({ option, flashing, onPress }) {
  const on = useSharedValue(0);
  useEffect(() => {
    on.value = withTiming(flashing ? 1 : 0, { duration: 120, easing: easings.ease });
  }, [flashing, on]);
  const cardStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], [colors.border, colors.accent]),
    backgroundColor: interpolateColor(on.value, [0, 1], [colors.surface, colors.accentTint]),
  }));
  const arrowStyle = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [colors.textMuted, colors.accent]),
  }));

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Animated.View style={[styles.card, flashing && styles.cardFlashRing, cardStyle]}>
        {option.icon ? <Text style={styles.cardIcon}>{option.icon}</Text> : null}
        <View style={styles.cardText}>
          <Text style={styles.cardLabel}>{option.label}</Text>
          <Text style={styles.cardSub}>{option.sub}</Text>
        </View>
        <Animated.Text style={[styles.cardArrow, arrowStyle]}>›</Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Buttons
// ─────────────────────────────────────────────────────────────

// .primaryBtn: :active scale(0.98) over --transition-fast
function PrimaryButton({ label, onPress, disabled, style, textStyle }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scale={0.98}
      style={[styles.primaryBtn, style]}
      accessibilityRole="button"
    >
      <Text style={[styles.primaryText, textStyle]}>{label}</Text>
    </PressableScale>
  );
}

// .ghostBtn has no :active style
function GhostButton({ label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.ghostBtn} accessibilityRole="button">
      <Text style={styles.ghostText}>{label}</Text>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Progress bar: width eases over 0.45s
// ─────────────────────────────────────────────────────────────

function ProgressBar({ pct }) {
  const { width } = useWindowDimensions();
  const fill = useSharedValue(pct);
  useEffect(() => {
    fill.value = withTiming(pct, { duration: 450, easing: easings.slow });
  }, [pct, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: (width * fill.value) / 100 }));

  return (
    <View style={styles.progressTrack}>
      <Animated.View style={[styles.progressFill, fillStyle]} />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Spinner: 0.75s linear, forever
// ─────────────────────────────────────────────────────────────

function Spinner() {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withRepeat(withTiming(360, { duration: 750, easing: Easing.linear }), -1, false);
  }, [turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return <Animated.View style={[styles.spinner, style]} />;
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const { user, markOnboardingComplete, patchUser } = useAuth();
  const insets = useSafeAreaInsets();
  const blurTarget = useRef(null);

  const [step, setStep]       = useState('welcome');
  const [answers, setAnswers] = useState({ goal: null, experience: null, equipment: null });
  const [flash, setFlash]     = useState(null);
  const [error, setError]     = useState(null);

  // ── Profile step state ───────────────────────────────────
  const [gender,      setGender]      = useState(null);
  const [dob,         setDob]         = useState('');
  const [weightVal,   setWeightVal]   = useState('');
  const [weightUnit,  setWeightUnit]  = useState('kg');
  const [heightVal,   setHeightVal]   = useState('');
  const [heightFt,    setHeightFt]    = useState('');
  const [heightIn,    setHeightIn]    = useState('');
  const [heightUnit,  setHeightUnit]  = useState('cm');
  const [avatarColor, setAvatarColor] = useState('#e8ff47');
  const [savingProfile,  setSavingProfile]  = useState(false);
  const [profileErrors,  setProfileErrors]  = useState({});
  const [showAgeGate,    setShowAgeGate]    = useState(false);

  const progressIdx = PROGRESS_STEPS.indexOf(step);
  const progressPct = progressIdx >= 0 ? (progressIdx / (PROGRESS_STEPS.length - 1)) * 100 : 0;
  const showProgress = progressIdx >= 0;

  function choose(field, value, nextStep) {
    setFlash(value);
    setAnswers(prev => ({ ...prev, [field]: value }));
    setTimeout(() => {
      setFlash(null);
      setStep(nextStep);
    }, 200);
  }

  // ── Profile step: switch height unit with conversion ────
  function switchHeightUnit(newUnit) {
    if (newUnit === heightUnit) return;
    if (newUnit === 'ft') {
      const cm = parseFloat(heightVal);
      if (!isNaN(cm) && cm > 0) {
        const { ft, in: ins } = { ft: Math.floor(cm / 2.54 / 12), in: Math.round((cm / 2.54) % 12) };
        setHeightFt(String(ft));
        setHeightIn(String(ins));
      }
    } else {
      const cm = ftInToCm(heightFt, heightIn);
      if (cm > 0) setHeightVal(String(cm));
    }
    setHeightUnit(newUnit);
  }

  // ── Birthday step: validate DOB + run the under-14 advisory gate ──
  function submitBirthday(skipAgeGate = false) {
    if (!dob) {
      setProfileErrors(p => ({ ...p, dob: 'Please enter your date of birth.' }));
      return;
    }

    // Age advisory: gym training under 14 isn't recommended, but the user decides.
    const age = ageFromDob(dob);
    if (!skipAgeGate && Number.isFinite(age) && age < MIN_RECOMMENDED_AGE) {
      setShowAgeGate(true);
      return;
    }

    setProfileErrors(p => ({ ...p, dob: null }));

    // Persist DOB right away so it survives even if the later profile step is
    // skipped. Best-effort + non-blocking: saveProfile re-sends it at step 5.
    apiFetch('/api/profile', {
      method:          'PUT',
      body:            JSON.stringify({ date_of_birth: dob }),
      noSessionExpiry: true,
    }).catch(() => { /* non-critical, re-sent at the profile step */ });

    setStep('goal');
  }

  async function saveProfile() {
    const errs = {};
    if (!gender) errs.gender = 'Please select your gender.';
    if (!weightVal || parseFloat(weightVal) <= 0)
      errs.weight = 'Please enter your body weight.';
    if (heightUnit === 'cm' && (!heightVal || parseFloat(heightVal) <= 0))
      errs.height = 'Please enter your height.';
    if (heightUnit === 'ft' && (!heightFt || parseFloat(heightFt) <= 0))
      errs.height = 'Please enter your height.';
    if (Object.keys(errs).length > 0) { setProfileErrors(errs); return; }
    setProfileErrors({});

    setSavingProfile(true);
    try {
      const body = { avatar_color: avatarColor, weight_unit: weightUnit };
      if (gender)              body.gender = gender;
      if (dob)                 body.date_of_birth = dob;
      if (weightVal)           body.body_weight_kg = weightUnit === 'lbs'
        ? parseFloat(weightVal) / 2.20462
        : parseFloat(weightVal);
      if (heightUnit === 'cm' && heightVal)
        body.height_cm = parseFloat(heightVal);
      if (heightUnit === 'ft' && (heightFt || heightIn))
        body.height_cm = ftInToCm(heightFt, heightIn);

      const res = await apiFetch('/api/profile', {
        method:          'PUT',
        body:            JSON.stringify(body),
        noSessionExpiry: true,
      });
      if (res.ok) {
        // Fixed in RN only (KNOWN_BUGS #15): the gender is patched too, so the top bar's
        // avatar and red dot are right at once. The web patches only the first two.
        patchUser({ avatar_color: avatarColor, weight_unit: weightUnit, gender });
      }
    } catch { /* non-critical, continue regardless */ }
    setSavingProfile(false);
    setStep('generate');
  }

  async function finalize(generatePlan) {
    setError(null);
    setStep('generating');
    try {
      const res = await apiFetch('/api/onboarding', {
        method: 'PUT',
        body: JSON.stringify({ ...answers, generate_plan: generatePlan }),
      });
      if (!res.ok) throw new Error();
      // Fixed in RN only (KNOWN_BUGS #13): the wait runs first, on the "Building your
      // program..." screen, and the request for the tab goes out before the route guard
      // flips, marked to skip AppStart. So "Build it" lands straight on My Workouts with the
      // "Before your first workout" banner. The web flips the guard first, shows Home, and
      // the banner never appears.
      await new Promise(r => setTimeout(r, generatePlan ? 1600 : 500));
      requestTab(
        generatePlan ? 'workouts' : 'home',
        generatePlan ? { newPlan: true } : null,
        { skipAppStart: true },
      );
      markOnboardingComplete();
    } catch {
      setError('Something went wrong. Please try again.');
      setStep('generate');
    }
  }

  const config = PLAN_CONFIGS[answers.experience];
  const scheme = config?.scheme[answers.goal];
  const bio    = config?.bio[answers.goal];

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      {/* While the age gate is open, screen readers see only the gate (the web's aria-modal). */}
      <BlurTargetView
        ref={blurTarget}
        style={styles.fill}
        importantForAccessibility={showAgeGate ? 'no-hide-descendants' : 'auto'}
      >
        {showProgress && <ProgressBar pct={progressPct} />}

        <Animated.View key={step} entering={contentEntering} style={styles.fill}>
          <KeyboardAwareScrollView
            bottomOffset={24}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.content,
              { paddingBottom: spacing.xl + insets.bottom },
            ]}
          >

            {/* ── Welcome ── */}
            {step === 'welcome' && (
              <View style={styles.step}>
                <Text style={styles.eyebrow}>Your coach is ready</Text>
                <Text style={styles.heading} accessibilityRole="header">Hey, {user?.username}.</Text>
                <Text style={styles.subtext}>
                  {'Before your first set, I want to ask you a few quick questions.\n'}
                  {"Takes less than a minute \u2014 and it'll shape everything we do here."}
                </Text>
                <PrimaryButton label={"Let's go →"} onPress={() => setStep('birthday')} />
              </View>
            )}

            {/* ── Birthday / age ── */}
            {step === 'birthday' && (
              <View style={styles.step}>
                <Text style={styles.eyebrow}>Step 1 of 5</Text>
                <Text style={styles.heading} accessibilityRole="header">{"When's your\nbirthday?"}</Text>
                <Text style={styles.subtext}>
                  {'We use this to tailor your training \u2014 and to make sure the gym is the right place for you right now.'}
                </Text>

                <FieldSection error={profileErrors.dob}>
                  <DateField
                    value={dob}
                    error={profileErrors.dob}
                    onChange={value => { setDob(value); setProfileErrors(p => ({ ...p, dob: null })); }}
                  />
                </FieldSection>

                <PrimaryButton label="Continue →" onPress={() => submitBirthday()} />
              </View>
            )}

            {/* ── Goal ── */}
            {step === 'goal' && (
              <ChoiceStep
                eyebrow="Step 2 of 5"
                heading={'What are we\ntraining for?'}
                options={GOALS}
                field="goal"
                nextStep="experience"
                flash={flash}
                onChoose={choose}
              />
            )}

            {/* ── Experience ── */}
            {step === 'experience' && (
              <ChoiceStep
                eyebrow="Step 3 of 5"
                heading={'How long have you\nbeen lifting?'}
                options={EXPERIENCE}
                field="experience"
                nextStep="equipment"
                flash={flash}
                onChoose={choose}
              />
            )}

            {/* ── Equipment ── */}
            {step === 'equipment' && (
              <ChoiceStep
                eyebrow="Step 4 of 5"
                heading={'What are we\nworking with?'}
                options={EQUIPMENT}
                field="equipment"
                nextStep="profile"
                flash={flash}
                onChoose={choose}
              />
            )}

            {/* ── Profile ── */}
            {step === 'profile' && (
              <View style={styles.step}>
                <Text style={styles.eyebrow}>Step 5 of 5</Text>
                <Text style={styles.heading} accessibilityRole="header">One last thing.</Text>
                <Text style={styles.subtext}>Help us personalise your experience.</Text>

                <View style={styles.profileForm}>

                  {/* Avatar colour */}
                  <FieldSection label="Avatar colour">
                    <AvatarColorPicker value={avatarColor} onChange={setAvatarColor} />
                  </FieldSection>

                  {/* Gender */}
                  <FieldSection label="Gender" error={profileErrors.gender}>
                    <GenderPills
                      value={gender}
                      error={profileErrors.gender}
                      onPress={value => {
                        setGender(prev => prev === value ? null : value);
                        setProfileErrors(p => ({ ...p, gender: null }));
                      }}
                    />
                  </FieldSection>

                  {/* Body weight */}
                  <FieldSection label="Body weight" error={profileErrors.weight}>
                    <InputRow>
                      <NumberInput
                        error={Boolean(profileErrors.weight)}
                        placeholder={'\u2014'}
                        value={weightVal}
                        onChangeText={value => { setWeightVal(value); setProfileErrors(p => ({ ...p, weight: null })); }}
                      />
                      <UnitToggle options={['kg', 'lbs']} value={weightUnit} onPress={setWeightUnit} />
                    </InputRow>
                  </FieldSection>

                  {/* Height */}
                  <FieldSection label="Height" error={profileErrors.height}>
                    <InputRow>
                      {heightUnit === 'cm' ? (
                        <NumberInput
                          error={Boolean(profileErrors.height)}
                          placeholder={'\u2014'}
                          value={heightVal}
                          onChangeText={value => { setHeightVal(value); setProfileErrors(p => ({ ...p, height: null })); }}
                        />
                      ) : (
                        <FtInInputs
                          ft={heightFt}
                          inches={heightIn}
                          error={Boolean(profileErrors.height)}
                          onChangeFt={value => { setHeightFt(value); setProfileErrors(p => ({ ...p, height: null })); }}
                          onChangeIn={setHeightIn}
                        />
                      )}
                      <UnitToggle options={['cm', 'ft']} value={heightUnit} onPress={switchHeightUnit} />
                    </InputRow>
                  </FieldSection>

                </View>

                <View style={styles.buttons}>
                  <PrimaryButton
                    label={savingProfile ? 'Saving…' : 'Continue →'}
                    onPress={() => saveProfile()}
                    disabled={savingProfile}
                  />
                  <GhostButton label="Skip for now" onPress={() => setStep('generate')} />
                </View>
              </View>
            )}

            {/* ── Generate plan ── */}
            {step === 'generate' && config && (
              <View style={styles.step}>
                <Text style={styles.eyebrow}>Almost there</Text>
                <Text style={styles.heading} accessibilityRole="header">{"Here's your\nprogram."}</Text>

                <View style={styles.programCard}>
                  <Text style={styles.programSplit}>{config.split}</Text>
                  <View style={styles.routineChips}>
                    {config.routines.map(r => (
                      <Text key={r} style={styles.routineChip}>{r}</Text>
                    ))}
                  </View>
                  <Text style={styles.programScheme}>{scheme}</Text>
                  <Text style={styles.programBio}>{bio}</Text>
                </View>

                {error && <Text style={styles.error}>{error}</Text>}

                <View style={styles.buttons}>
                  <PrimaryButton label="Build it →" onPress={() => finalize(true)} />
                  <GhostButton label="I'll start empty" onPress={() => finalize(false)} />
                </View>
              </View>
            )}

            {/* ── Generating ── */}
            {step === 'generating' && (
              <View style={[styles.step, styles.stepCentered]}>
                <Spinner />
                <Text style={styles.generatingText}>Building your program...</Text>
              </View>
            )}

          </KeyboardAwareScrollView>
        </Animated.View>
      </BlurTargetView>

      {/* ── Age advisory gate (under 14) ── */}
      {showAgeGate && (
        <AgeGate
          blurTarget={blurTarget}
          insets={insets}
          onLater={() => setShowAgeGate(false)}
          onContinue={() => { setShowAgeGate(false); submitBirthday(true); }}
        />
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Age advisory gate. Sizes follow the web's clamp() rules for the screen width.
// ─────────────────────────────────────────────────────────────

const clamp = (min, value, max) => Math.min(Math.max(value, min), max);

function AgeGate({ blurTarget, insets, onLater, onContinue }) {
  const { width } = useWindowDimensions();
  const vw = width / 100;
  const titleSize   = clamp(32, 7 * vw, 41.6);
  const bodySize    = clamp(13, 3.6 * vw, 14);
  const primarySize = clamp(17, 4.6 * vw, 19);

  const cardSizing = {
    paddingTop:        clamp(26, 6 * vw, 34),
    paddingHorizontal: clamp(22, 5 * vw, 28),
    paddingBottom:     clamp(22, 5 * vw, 26),
  };
  const bodyStyle = [styles.gateBody, { fontSize: bodySize, lineHeight: lh(bodySize, 1.65) }];

  return (
    <Animated.View
      entering={gateEntering}
      style={[
        styles.gateOverlay,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
      ]}
      accessibilityViewIsModal
    >
      {/* backdrop-filter: blur(8px) under the dim layer */}
      <BlurView
        blurTarget={blurTarget}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={32}
        tint="dark"
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, styles.gateDim]} />

      <Animated.View entering={gateCardEntering} style={[styles.gateCard, cardSizing]}>
        <View style={styles.gateBadge}>
          <Text style={styles.gateBadgeText}>14</Text>
        </View>
        <Text
          style={[styles.gateTitle, { fontSize: titleSize, lineHeight: titleSize, letterSpacing: em(0.02, titleSize) }]}
          accessibilityRole="header"
        >
          Maybe in a few years
        </Text>
        <Text style={[bodyStyle, styles.gateBodyFirst]}>
          {"Looks like you're under 14. Structured gym training usually isn't recommended before then \u2014 growing bodies are still developing, and heavy lifting can put real strain on bones and joints that aren't quite ready yet."}
        </Text>
        <Text style={[bodyStyle, styles.gateBodyLast]}>
          {"The best thing right now is to move, play sports, and have fun staying active. Atlas will be right here when you're ready. 💪"}
        </Text>
        <View style={styles.buttons}>
          <PrimaryButton
            label="I'll come back later"
            onPress={onLater}
            style={styles.gatePrimary}
            textStyle={{ fontSize: primarySize, letterSpacing: em(0.1, primarySize) }}
          />
          <PressableScale onPress={onContinue} scale={0.98} style={styles.gateGhost} accessibilityRole="button">
            <Text style={styles.ghostText}>Continue anyway</Text>
          </PressableScale>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles (OnboardingPage.module.css with the 600px phone rules). Text inherits the body's
// line-height 1.6 unless a rule sets one. The headings are <h1>/<h2>: Chrome draws Bebas Neue
// (400 only) in synthetic bold, which Android reproduces for a 700 request. Text inside a
// <button> without its own font-family (.cardSub, .cardArrow) uses the system font.
// ─────────────────────────────────────────────────────────────

const HEADING_SIZE = 41.6;   // 2.6rem

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  fill: {
    flex: 1,
  },

  // Progress bar
  progressTrack: {
    height: 3,
    backgroundColor: colors.surface2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },

  // Content area
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.md,
  },

  // Step container
  step: {
    width: '100%',
    maxWidth: 480,
    gap: spacing.lg,
  },
  stepCentered: {
    alignItems: 'center',
  },

  eyebrow: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '800',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.18, 10),
    textTransform: 'uppercase',
    color: colors.accent,
  },
  heading: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: HEADING_SIZE,
    lineHeight: HEADING_SIZE * 0.95,
    letterSpacing: em(0.02, HEADING_SIZE),
    color: colors.text,
  },
  subtext: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: lh(15),
    color: colors.textMuted,
  },

  // Option cards
  cards: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 70,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  cardFlashRing: {
    boxShadow: `0 0 0 1px ${colors.accent}`,
  },
  cardIcon: {
    ...textReset,
    fontSize: 26,
    lineHeight: 26,
  },
  cardText: {
    flex: 1,
    gap: 3,
  },
  cardLabel: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 20,
    letterSpacing: em(0.03, 20),
    color: colors.text,
  },
  cardSub: {
    ...textReset,
    fontWeight: '500',
    fontSize: 12,
    color: colors.textMuted,
  },
  cardArrow: {
    ...textReset,
    fontSize: 22,
  },

  // Buttons
  primaryBtn: {
    height: 52,
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 18,
    letterSpacing: em(0.1, 18),
    color: colors.onAccent,
  },
  ghostBtn: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '500',
    fontSize: 14,
    letterSpacing: em(0.03, 14),
    color: colors.textMuted,
  },
  buttons: {
    gap: 10,
  },

  // Program card
  programCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accentFaint,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: 12,
  },
  programSplit: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '800',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.18, 10),
    textTransform: 'uppercase',
    color: colors.accent,
  },
  routineChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  routineChip: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 14,
    lineHeight: lh(14, 1.4),
    letterSpacing: em(0.05, 14),
    color: colors.onAccent,
    backgroundColor: colors.accent,
    borderRadius: 4,
    overflow: 'hidden',
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  programScheme: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: em(0.02, 13),
    color: colors.text,
  },
  programBio: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: lh(13),
    color: colors.textMuted,
  },

  error: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: lh(13),
    color: colors.danger,
  },

  // Generating
  spinner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: colors.surface2,
    borderTopColor: colors.accent,
  },
  generatingText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: lh(22),
    letterSpacing: em(0.04, 22),
    color: colors.textMuted,
    textAlign: 'center',
  },

  // Profile step
  profileForm: {
    gap: 20,
  },

  // Age gate
  gateOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  gateDim: {
    backgroundColor: colors.gateBackdrop,
  },
  gateCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    boxShadow: shadows.card,
    alignItems: 'stretch',
  },
  gateBadge: {
    width: 64,
    height: 64,
    marginBottom: 20,
    alignSelf: 'center',
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.supersetTint,
    borderWidth: 1.5,
    borderColor: colors.supersetBorder,
  },
  gateBadgeText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: em(0.04, 30),
    color: colors.superset,
  },
  gateTitle: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 14,
  },
  gateBody: {
    ...textReset,
    fontFamily: fonts.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  gateBodyFirst: {
    marginBottom: 12,
  },
  gateBodyLast: {
    marginBottom: 24,
  },
  gatePrimary: {
    height: 54,
  },
  gateGhost: {
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
