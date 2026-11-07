// mobile/src/components/PressableScale.js
// ─────────────────────────────────────────────────────────────
// A Pressable with the web's :active feedback: it eases to a smaller scale and/or a lower
// opacity while pressed (CSS `transition: opacity, transform`). `containerStyle` sizes the
// touch target in its parent (flex, margins); `style` is the visual box.
// ─────────────────────────────────────────────────────────────
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { durations, easings } from '../theme';

export default function PressableScale({
  scale = 1,
  opacity = 1,
  duration = durations.fast,
  containerStyle,
  style,
  children,
  ...pressableProps
}) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - (1 - opacity) * pressed.value,
    transform: [{ scale: 1 - (1 - scale) * pressed.value }],
  }));

  const animateTo = value => {
    pressed.value = withTiming(value, { duration, easing: easings.ease });
  };

  return (
    <Pressable
      style={containerStyle}
      onPressIn={() => animateTo(1)}
      onPressOut={() => animateTo(0)}
      {...pressableProps}
    >
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}
