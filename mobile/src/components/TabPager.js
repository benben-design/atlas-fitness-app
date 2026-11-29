// mobile/src/components/TabPager.js
// ─────────────────────────────────────────────────────────────
// The swipeable tab panes from client/src/App.jsx (AppLayout), on the UI thread. Every page
// stays mounted, so each keeps its state. Same rules as the web's touch handler:
//  - direction lock after 5 px; a vertical drag is left to the page's own scroll view
//  - release past 30% of the width, or a flick faster than 0.3 px/ms after 20 px, switches
//  - x0.3 rubber band past the first and last tab
//  - snap duration from the remaining distance and the release speed (floor 400 px/s),
//    clamped to 120-320 ms, eased with cubic-bezier(0.25, 0.46, 0.45, 0.94)
//  - a touch stops a running snap where it is (the web's touchstart); one that ends as a tap
//    or a vertical scroll resumes the snap to the current tab. Fixed in RN only (KNOWN_BUGS
//    #12): the web never resumes it and leaves the pages stuck between two tabs
// Pages read whether they are the visible tab with useIsTabActive().
// ─────────────────────────────────────────────────────────────
import { createContext, useContext, useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { easings } from '../theme';

const DIST_RATIO      = 0.3;   // of the screen width
const VEL_THRESH      = 0.3;   // px/ms
const MIN_FLICK_PX    = 20;
const EDGE_RESISTANCE = 0.3;

const TabActiveContext = createContext(false);

// true while this page is the visible tab and the tab screen itself is in front
export const useIsTabActive = () => useContext(TabActiveContext);

function snapDuration(distance, velocityPxMs) {
  'worklet';
  const speed = Math.max(Math.abs(velocityPxMs) * 1000, 400);   // px/s
  return Math.min(Math.max((distance / speed) * 1000, 120), 320);
}

export default function TabPager({ pages, activeIndex, focused, swipeEnabled, onIndexChange }) {
  const { width } = useWindowDimensions();
  const count = pages.length;

  const index  = useSharedValue(activeIndex);
  const offset = useSharedValue(-activeIndex * width);
  const dragging = useSharedValue(false);   // the current touch became a horizontal swipe

  // A tab-bar tap animates to the new tab. A swipe has already set `index` and started its
  // own snap on the UI thread, so the matching state change is skipped here.
  useEffect(() => {
    if (index.value === activeIndex) return;
    index.value = activeIndex;
    const target = -activeIndex * width;
    offset.value = withTiming(target, {
      duration: snapDuration(Math.abs(target - offset.value), 0),
      easing: easings.swipe,
    });
  }, [activeIndex, width, index, offset]);

  const pan = usePanGesture({
    activeOffsetX: [-5, 5],
    failOffsetY: [-5, 5],
    enabled: swipeEnabled,
    // Every touch on the pages stops a running snap where it is, as the web's touchstart does.
    onBegin: () => {
      'worklet';
      dragging.value = false;
      cancelAnimation(offset);
    },
    onActivate: () => {
      'worklet';
      dragging.value = true;
      cancelAnimation(offset);
    },
    onUpdate: (e) => {
      'worklet';
      const i = index.value;
      let drag = e.translationX;
      if ((i === 0 && drag > 0) || (i === count - 1 && drag < 0)) drag *= EDGE_RESISTANCE;
      offset.value = -i * width + drag;
    },
    onDeactivate: (e) => {
      'worklet';
      const i = index.value;
      const velocity = e.canceled ? 0 : e.velocityX / 1000;   // px/ms
      let next = i;
      if (!e.canceled) {
        const dx = e.translationX;
        const goNext = i < count - 1 && (dx < -width * DIST_RATIO || (velocity < -VEL_THRESH && dx < -MIN_FLICK_PX));
        const goPrev = i > 0         && (dx >  width * DIST_RATIO || (velocity >  VEL_THRESH && dx >  MIN_FLICK_PX));
        next = goNext ? i + 1 : goPrev ? i - 1 : i;
      }
      const target = -next * width;
      offset.value = withTiming(target, {
        duration: snapDuration(Math.abs(target - offset.value), velocity),
        easing: easings.swipe,
      });
      if (next !== i) {
        index.value = next;
        scheduleOnRN(onIndexChange, next);
      }
    },
    // Runs after every touch. One that never became a swipe (a tap, a vertical scroll, a
    // press held still) resumes the snap it stopped, to the current tab (KNOWN_BUGS #12).
    onFinalize: () => {
      'worklet';
      if (dragging.value) { dragging.value = false; return; }
      const target = -index.value * width;
      if (offset.value === target) return;
      offset.value = withTiming(target, {
        duration: snapDuration(Math.abs(target - offset.value), 0),
        easing: easings.swipe,
      });
    },
  });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.viewport}>
        <Animated.View style={[styles.row, { width: width * count }, rowStyle]}>
          {pages.map((Page, i) => {
            const visible = i === activeIndex;
            return (
              <View
                key={i}
                style={[styles.pane, { left: i * width, width }]}
                pointerEvents={visible ? 'auto' : 'none'}
                importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
              >
                <TabActiveContext.Provider value={focused && visible}>
                  <Page />
                </TabActiveContext.Provider>
              </View>
            );
          })}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    overflow: 'hidden',
  },
  row: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  pane: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
});
