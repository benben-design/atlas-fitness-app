// mobile/src/components/Sheet.js
// ─────────────────────────────────────────────────────────────
// Bottom sheet with drag to dismiss: client/src/hooks/useDragDismiss.js plus the overlay and
// sheet boxes every web sheet repeats in its CSS module. The web portals these sheets to
// <body>, above the top bar and the tab bar, so this one is a Modal.
//
// Mount it while the sheet is open (the web renders `{open && <Sheet />}`): it slides in on
// mount, and it disappears at once when unmounted, as the web's sheets do on a close button
// or a backdrop tap. Only a drag plays the 300 ms exit, then calls onClose.
//
// Drag rules, as in useDragDismiss:
//  - only from <SheetDragZone> (the web's handle ref), only downwards: an upward move is
//    ignored and leaves the sheet where it was
//  - the first real downward move cancels the entrance animation
//  - release past `threshold` px (default 150) or faster than 0.5 px/ms dismisses; velocity
//    from the last 5 positions (newest against the third newest), like the web
//  - dismiss: 300 ms cubic-bezier(0.4, 0, 1, 1) down by the sheet's height, backdrop to 0
//    over 300 ms ease, onClose after 300 ms
//  - snap back: 400 ms cubic-bezier(0.25, 1, 0.5, 1), backdrop back over 300 ms ease
//  - backdrop opacity during the drag: max(0, 1 - dy / 200)
//  - the drag zone and the backdrop ignore touches for 400 ms after mount (the web blocks the
//    ghost events of the tap that opened the sheet)
// Native additions: Android back closes the top sheet (Modal onRequestClose), and the sheet
// rises above the keyboard (react-native-keyboard-controller). While it is up the sheet is
// also capped to the room between the status bar and the keyboard (its minHeight / height
// shrink to fit), so the header and ✕ stay on screen and the body's ScrollView shrinks and
// keeps the focused field in view (KNOWN_BUGS #39). With the keyboard down the cap is the
// whole window below the status bar, so the layout is what the sheet's own style gives.
// ─────────────────────────────────────────────────────────────
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import { KeyboardAvoidingView, useKeyboardState, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, easings } from '../theme';

const GHOST_GUARD_MS   = 400;
const VELOCITY_DISMISS = 0.5;   // px/ms
const DISMISS_MS       = 300;
const SNAP_MS          = 400;
const KEYBOARD_GAP     = 10;    // dp of sheet surface kept above the keyboard (#39)
const BACKDROP_MS      = 300;
const dismissEasing    = Easing.bezier(0.4, 0, 1, 1);
const snapEasing       = Easing.bezier(0.25, 1, 0.5, 1);

const DragContext = createContext(null);

// A sheet's own height value in dp: a number as is, a percentage of the dock (the whole
// window, which is what Yoga resolves it against while the keyboard is down), else null.
function toPx(value, windowHeight) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.endsWith('%')) {
    const pct = parseFloat(value);
    if (Number.isFinite(pct)) return (windowHeight * pct) / 100;
  }
  return null;
}

export default function Sheet({
  onClose,
  threshold = 150,
  // Entrance, per web sheet: slide up over enterDuration with enterEasing, backdrop fades in
  // over backdropFadeDuration with `ease`.
  enterDuration = 260,
  enterEasing = easings.slow,
  backdropFadeDuration = 180,
  backdropColor = 'rgba(0, 0, 0, 0.6)',
  // Optional backdrop-filter: blur(), drawn from a BlurTargetView (useTabs().blurTarget) and
  // faded with the backdrop, as the filter fades with the overlay's opacity on the web.
  blurTarget,
  blurIntensity = 16,
  style,
  children,
}) {
  const { height: windowHeight } = useWindowDimensions();

  const translateY = useSharedValue(windowHeight);   // off screen until measured
  const backdrop   = useSharedValue(0);
  const sheetH     = useSharedValue(0);
  const entered    = useSharedValue(false);
  const [armed, setArmed] = useState(false);

  // Drag state (UI thread)
  const startY  = useSharedValue(0);
  const lastY   = useSharedValue(0);    // the finger's latest position (the web's touchend clientY)
  const moved   = useSharedValue(false);
  const lastYs  = useSharedValue([]);   // [{ y, t }], at most 5

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeTimer = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setArmed(true), GHOST_GUARD_MS);
    backdrop.value = withTiming(1, { duration: backdropFadeDuration, easing: easings.ease });
    return () => {
      clearTimeout(t);
      clearTimeout(closeTimer.current);
    };
  }, [backdrop, backdropFadeDuration]);

  const closeAfterDrag = () => {
    closeTimer.current = setTimeout(() => onCloseRef.current?.(), DISMISS_MS);
  };

  const onSheetLayout = e => {
    const h = e.nativeEvent.layout.height;
    sheetH.value = h;
    if (!entered.value) {
      entered.value = true;
      translateY.value = h;
      translateY.value = withTiming(0, { duration: enterDuration, easing: enterEasing });
    }
  };

  const pan = usePanGesture({
    enabled: armed,
    activeOffsetY: [-5, 5],
    onBegin: e => {
      'worklet';
      startY.value = e.absoluteY;
      lastY.value = e.absoluteY;
      moved.value = false;
      lastYs.value = [{ y: e.absoluteY, t: Date.now() }];
    },
    onUpdate: e => {
      'worklet';
      lastY.value = e.absoluteY;
      const dy = e.absoluteY - startY.value;
      if (dy <= 0) return;
      if (!moved.value) {
        // First real downward movement: freeze the entrance / snap animations
        moved.value = true;
        cancelAnimation(translateY);
        cancelAnimation(backdrop);
      }
      const ys = lastYs.value.slice();
      ys.push({ y: e.absoluteY, t: Date.now() });
      if (ys.length > 5) ys.shift();
      lastYs.value = ys;
      translateY.value = dy;
      backdrop.value = Math.max(0, 1 - dy / 200);
    },
    onFinalize: () => {
      'worklet';
      if (!moved.value) return;   // no real movement: leave the sheet untouched
      moved.value = false;
      const dy = lastY.value - startY.value;

      const ys = lastYs.value;
      let velocity = 0;
      if (ys.length >= 2) {
        const recent = ys[ys.length - 1];
        const older  = ys[Math.max(0, ys.length - 3)];
        const dt = recent.t - older.t;
        if (dt > 0) velocity = (recent.y - older.y) / dt;
      }

      if (dy > threshold || velocity > VELOCITY_DISMISS) {
        translateY.value = withTiming(sheetH.value, { duration: DISMISS_MS, easing: dismissEasing });
        backdrop.value = withTiming(0, { duration: BACKDROP_MS, easing: easings.ease });
        scheduleOnRN(closeAfterDrag);
      } else {
        translateY.value = withTiming(0, { duration: SNAP_MS, easing: snapEasing });
        backdrop.value = withTiming(1, { duration: BACKDROP_MS, easing: easings.ease });
      }
    },
  });

  const sheetStyle    = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  // ── Keyboard fit (#39) ──────────────────────────────────
  // The padding below lifts the sheet by the keyboard's height; a sheet taller than the room
  // left above it (ExerciseConfigSheet's 67% minHeight, SupersetConfigSheet's 70% height)
  // then lost its header off the top. The keyboard height animates with the padding, frame
  // by frame (0 when closed, minus the keyboard height when open).
  const insets = useSafeAreaInsets();
  const { height: keyboardHeight, progress: keyboardProgress } = useReanimatedKeyboardAnimation();
  const own    = StyleSheet.flatten(style) ?? {};
  const room   = windowHeight - insets.top;
  const ownMin = toPx(own.minHeight, windowHeight) ?? 0;
  const ownMax = toPx(own.maxHeight, windowHeight) ?? room;
  const ownH   = toPx(own.height,    windowHeight);
  // Until the room is smaller than a value, the sheet's own value is passed through as it
  // was written (a percentage stays a percentage), so the closed layout is the same to the px
  const rawMin = own.minHeight ?? 0;
  const rawMax = own.maxHeight ?? room;
  const rawH   = own.height;
  const fitStyle = useAnimatedStyle(() => {
    const avail = room + keyboardHeight.value;
    const fit = {
      minHeight: avail < ownMin ? avail : rawMin,
      maxHeight: avail < ownMax ? avail : rawMax,
    };
    if (ownH !== null) fit.height = avail < ownH ? avail : rawH;
    return fit;
  });

  // A strip of the sheet's own surface between its content and the keyboard, so a focused
  // field scrolled into view does not sit flush on the keyboard (Android scrolls it exactly
  // to the viewport's edge). Mounted only while the keyboard is up and grown with its
  // animation, so the closed layout has no extra child (a sheet `gap` would count it).
  const keyboardShown = useKeyboardState(s => s.isVisible);
  const keyboardGapStyle = useAnimatedStyle(() => ({ height: KEYBOARD_GAP * keyboardProgress.value }));

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => onCloseRef.current?.()}
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: backdropColor }, backdropStyle]}>
          {blurTarget ? (
            <BlurView
              blurTarget={blurTarget}
              blurMethod="dimezisBlurViewSdk31Plus"
              intensity={blurIntensity}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <Pressable
            style={styles.fill}
            disabled={!armed}
            onPress={() => onCloseRef.current?.()}
            accessibilityLabel="Close"
          />
        </Animated.View>

        <KeyboardAvoidingView behavior="padding" style={styles.dock} pointerEvents="box-none">
          <Animated.View style={[styles.sheet, style, fitStyle, sheetStyle]} onLayout={onSheetLayout}>
            <DragContext.Provider value={pan}>
              {children}
              {keyboardShown ? <Animated.View style={keyboardGapStyle} pointerEvents="none" /> : null}
            </DragContext.Provider>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

// The part of the sheet that starts a drag (the web's handleRef): the handle bar and header.
export function SheetDragZone({ style, children }) {
  const pan = useContext(DragContext);
  if (!pan) throw new Error('SheetDragZone must be inside a Sheet');
  return (
    <GestureDetector gesture={pan}>
      <View style={style} collapsable={false}>{children}</View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dock: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
  },
  // The box every web sheet shares: surface, 20px top corners, a top border
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
});
