// mobile/src/components/ExitDialog.js
// ─────────────────────────────────────────────────────────────
// "LEAVING?" confirmation shown on Android back from Home (client/src/App.jsx +
// App.module.css). Tapping the backdrop or STAY closes it; LEAVE closes the app.
// ─────────────────────────────────────────────────────────────
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Keyframe } from 'react-native-reanimated';
import PressableScale from './PressableScale';
import { colors, easings, em, fonts, radii, textReset } from '../theme';

// exitOverlayIn: 160ms ease. exitCardIn: 200ms cubic-bezier(0.16, 1, 0.3, 1).
const overlayEntering = new Keyframe({
  0:   { opacity: 0 },
  100: { opacity: 1, easing: easings.ease },
}).duration(160);

const cardEntering = new Keyframe({
  0:   { opacity: 0, transform: [{ scale: 0.94 }, { translateY: 10 }] },
  100: { opacity: 1, transform: [{ scale: 1 }, { translateY: 0 }], easing: easings.slow },
}).duration(200);

export default function ExitDialog({ onStay, onLeave }) {
  return (
    <Animated.View entering={overlayEntering} style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onStay} accessibilityLabel="Stay" />

      <Animated.View entering={cardEntering} style={styles.card}>
        <View style={styles.accentBar} />
        <Text style={styles.title}>LEAVING?</Text>
        <Text style={styles.body}>Close Atlas and return to your home screen?</Text>

        <View style={styles.buttons}>
          <PressableScale
            onPress={onStay}
            scale={0.96}
            opacity={0.6}
            duration={120}
            containerStyle={styles.buttonSlot}
            style={[styles.button, styles.stay]}
          >
            <Text style={[styles.buttonText, styles.stayText]}>STAY</Text>
          </PressableScale>
          <PressableScale
            onPress={onLeave}
            scale={0.96}
            opacity={0.82}
            duration={120}
            containerStyle={styles.buttonSlot}
            style={[styles.button, styles.leave]}
          >
            <Text style={[styles.buttonText, styles.leaveText]}>LEAVE</Text>
          </PressableScale>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: colors.surface2,
    borderRadius: radii.lg,
    paddingTop: 32,
    paddingHorizontal: 28,
    paddingBottom: 28,
    borderWidth: 1,
    borderColor: 'rgba(232, 255, 71, 0.15)',
    boxShadow: '0 24px 64px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(232, 255, 71, 0.04)',
  },
  accentBar: {
    width: 36,
    height: 3,
    marginBottom: 20,
    borderRadius: 2,
    backgroundColor: colors.accent,
    boxShadow: '0 0 14px rgba(232, 255, 71, 0.45)',
  },
  // An <h2> on the web: bold by default, so Chrome draws Bebas Neue (400 only) in synthetic
  // bold. Android fakes the same bold for a 700 request.
  title: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 46,
    lineHeight: 46,
    letterSpacing: em(0.03, 46),
    color: colors.text,
    marginBottom: 10,
  },
  body: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 14 * 1.55,
    color: colors.textMuted,
    marginBottom: 28,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
  },
  buttonSlot: {
    flex: 1,
  },
  button: {
    height: 52,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stay: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  leave: {
    backgroundColor: colors.accent,
  },
  buttonText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 20,
    letterSpacing: em(0.1, 20),
  },
  stayText: {
    color: colors.textMuted,
  },
  leaveText: {
    color: colors.onAccent,
    fontWeight: '700',
  },
});
