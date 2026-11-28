// mobile/src/components/ConfirmSheet.js
// ─────────────────────────────────────────────────────────────
// The bottom confirm sheet that replaces window.confirm on the web (DeleteConfirmSheet in
// client/src/pages/MyWorkoutsPage.jsx, .confirm* in its CSS module): a dimmed overlay and a
// sheet with a handle bar, a title, a line of text, a danger button and a plain Cancel.
//  - overlay fades in over 200 ms ease; the sheet slides up over 280 ms
//    cubic-bezier(0.16, 1, 0.3, 1); both vanish at once when unmounted (no exit animation)
//  - tapping the overlay cancels; there is no drag (the handle is only drawn)
// It fills the box its parent gives it (absolute). On the web it is position: fixed inside
// the page, so the caller decides where that box is (see MyWorkoutsScreen).
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, easings, em, fonts, radii, spacing, textReset } from '../theme';

const OVERLAY_MS = 200;
const SLIDE_MS   = 280;

export default function ConfirmSheet({
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) {
  const insets  = useSafeAreaInsets();
  const overlay = useSharedValue(0);
  const slide   = useSharedValue(0);   // 0 = translateY(100%), 1 = in place
  const height  = useSharedValue(0);

  useEffect(() => {
    overlay.value = withTiming(1, { duration: OVERLAY_MS, easing: easings.ease });
  }, [overlay]);

  const onLayout = e => {
    if (height.value) return;
    height.value = e.nativeEvent.layout.height;
    slide.value = withTiming(1, { duration: SLIDE_MS, easing: easings.slow });
  };

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlay.value }));
  // Hidden below its box until measured, so the first frame never shows it in place
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: height.value ? 1 : 0,
    transform: [{ translateY: (1 - slide.value) * height.value }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}>
        <Pressable style={styles.fill} onPress={onCancel} accessibilityLabel={cancelLabel} />
      </Animated.View>

      <Animated.View
        style={[styles.sheet, { paddingBottom: spacing.xl + insets.bottom }, sheetStyle]}
        onLayout={onLayout}
        accessibilityViewIsModal
      >
        <View style={styles.handle} />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{message}</Text>
        <View style={styles.actions}>
          <Pressable style={styles.deleteBtn} onPress={onConfirm} accessibilityRole="button">
            <Text style={styles.deleteText}>{confirmLabel}</Text>
          </Pressable>
          <Pressable style={styles.cancelBtn} onPress={onCancel} accessibilityRole="button">
            <Text style={styles.cancelText}>{cancelLabel}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: {
    backgroundColor: colors.overlayDim,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  // <h2>: Bebas at the heading weight (synthetic bold), letter-spacing 0.03em
  title: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 26,
    lineHeight: 28.6,
    letterSpacing: em(0.03, 26),
    color: colors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  sub: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 22.4,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
  deleteBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  deleteText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 21,           // Bebas "normal" line height, as measured in Chrome (53px button)
    letterSpacing: em(0.08, 16),
    color: colors.danger,
  },
  // A <button> with no font-family: the system font
  cancelBtn: {
    alignItems: 'center',
    padding: spacing.sm,
  },
  cancelText: {
    ...textReset,
    fontSize: 14,
    lineHeight: 16,
    color: colors.textMuted,
  },
});
