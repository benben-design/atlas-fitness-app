// mobile/src/components/Spinner.js
// ─────────────────────────────────────────────────────────────
// The web's CSS ring spinner (`border: 2px solid <track>; border-top-color: <head>;
// animation: spin 0.65s linear infinite`), used by the step 04 sheets and the picker.
//  - light: 24px, border-colored track, lime head (loading states on dark surfaces)
//  - dark:  18px, rgba(10, 10, 15, 0.3) track, #0a0a0f head (inside lime buttons)
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { colors } from '../theme';

const TONES = {
  light: { size: 24, track: colors.border,       head: colors.accent },
  dark:  { size: 18, track: colors.spinnerTrack, head: colors.onAccent },
};

export default function Spinner({ tone = 'light', duration = 650 }) {
  const t = TONES[tone];
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withRepeat(withTiming(360, { duration, easing: Easing.linear }), -1, false);
  }, [turn, duration]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Animated.View
      style={[{
        width: t.size,
        height: t.size,
        borderRadius: t.size / 2,
        borderWidth: 2,
        borderColor: t.track,
        borderTopColor: t.head,
      }, style]}
      accessibilityRole="progressbar"
    />
  );
}
