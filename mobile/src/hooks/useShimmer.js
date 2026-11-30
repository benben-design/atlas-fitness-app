// mobile/src/hooks/useShimmer.js
// ─────────────────────────────────────────────────────────────
// The skeletons' `animation: shimmer 1.4s ease infinite` (opacity 0.3 -> 0.7 -> 0.3, ease
// each half), shared by My Workouts and the routine detail. With a delay (the web's
// `animation-delay: 0.2s` on the short line) the element is fully opaque until it starts,
// because the web's animation has no fill-mode.
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import {
  useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { easings } from '../theme';

export function useShimmer(delay) {
  const opacity = useSharedValue(delay ? 1 : 0.3);
  useEffect(() => {
    const loop = withRepeat(withSequence(
      withTiming(0.7, { duration: 700, easing: easings.ease }),
      withTiming(0.3, { duration: 700, easing: easings.ease }),
    ), -1);
    opacity.value = delay
      ? withDelay(delay, withSequence(withTiming(0.3, { duration: 0 }), loop))
      : loop;
  }, [delay, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
}
