// mobile/src/components/Toast.js
// ─────────────────────────────────────────────────────────────
// The web's page toast (.toast in MyWorkoutsPage.module.css, repeated in WorkoutDetailPage,
// ProgressPage and AddToWorkoutSheet): a pill centered at the bottom, 12px above the tab bar
// on phones, wrapping inside a 24px margin on each side. It fades up over 200 ms ease when it
// appears; a new message while it is shown only swaps the text, as on the web.
//
// The caller places it: `bottom` is the distance from the bottom of the box it sits in.
// Timing lives in useToast (src/hooks/useToast.js).
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, easings, fonts, lh, shadows, textReset } from '../theme';

const FADE_MS = 200;
const RISE_PX = 18;   // @keyframes fadeUp

export default function Toast({ message, bottom }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: FADE_MS, easing: easings.ease });
  }, [progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * RISE_PX }],
  }));

  return (
    <View style={[styles.row, { bottom }]} pointerEvents="box-none">
      <Animated.View style={[styles.toast, style]}>
        <Text style={styles.text}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // left: 50% + translateX(-50%) with max-width: calc(100vw - 48px)
  row: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  toast: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 20,
    boxShadow: shadows.card,
  },
  text: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '400',
    fontSize: 13,
    lineHeight: lh(13),
    color: colors.text,
    textAlign: 'center',
  },
});
