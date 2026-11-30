// mobile/src/screens/AppShell.js
// ─────────────────────────────────────────────────────────────
// The tab screen: AppLayout + Navbar from client/src/App.jsx. Five pages in a swipeable pager
// (all mounted, so each keeps its state), the top bar and bottom tab bar above them, Android
// back handling and the exit dialog. A fresh start always opens on Home; other screens ask
// for a given tab with requestTab() (src/lib/tabRequest.js), the web's navigate to a tab route.
// Profile and the active workout unmount this content while open (src/lib/tabLayout.js).
// The routine detail is a pane in here, between the pages and the bars, as the web draws
// #detail-pane inside AppLayout (src/lib/routineDetail.js).
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View, useWindowDimensions } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { useFocusEffect, useIsFocused } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { BarChart2, Clock, Dumbbell, Home, MessageSquare } from 'lucide-react-native';
import ExitDialog from '../components/ExitDialog';
import { TabBar, TopBar } from '../components/Navbar';
import { TabOverlayHost } from '../components/TabOverlay';
import TabPager from '../components/TabPager';
import { TabsContext } from '../hooks/useTabs';
import MyWorkoutsScreen from './MyWorkoutsScreen';
import WorkoutDetailScreen from './WorkoutDetailScreen';
import { placeholderTab } from './Placeholder';
import { closeRoutineDetail, getRoutineDetail, subscribeRoutineDetail } from '../lib/routineDetail';
import { isOutsideTabLayoutOpen, subscribeOutsideTabLayout } from '../lib/tabLayout';
import { peekPendingTabRequest, subscribeTabRequests, takePendingTabRequest } from '../lib/tabRequest';
import { exitApp } from '../../modules/atlas-app';
import { colors, easings } from '../theme';

// The one place the tab order lives: the bottom bar, the swipe order and every index below
// follow it. Home sits in the middle (Ben, 2026-11-30): a deliberate divergence from the web,
// which keeps Workouts, Home, History, Progress, Coach (MIGRATION_PROGRESS.md, Decisions).
const TABS = [
  { key: 'workouts', label: 'Workouts', Icon: Dumbbell,      Page: MyWorkoutsScreen },
  { key: 'history',  label: 'History',  Icon: Clock,         Page: placeholderTab('History') },
  { key: 'home',     label: 'Home',     Icon: Home,          Page: placeholderTab('Home') },
  { key: 'progress', label: 'Progress', Icon: BarChart2,     Page: placeholderTab('Progress') },
  { key: 'coach',    label: 'Coach',    Icon: MessageSquare, Page: placeholderTab('Coach') },
];
const PAGES = TABS.map(t => t.Page);

// ── AppStart (client/src/App.jsx) ────────────────────────────
// The web's first visit to the tab layout in a page load always opens Home, even when it was
// sent to another tab (the onboarding guard sends /workouts); later visits open the requested
// tab. The flag is module-level, like the web's, so it resets only when the JS app reloads.
// Render only reads it (a navigation render can be discarded and redone); the mount effect
// sets it and clears the pending request. A request sent with skipAppStart (the end of
// onboarding, fixed in RN only: KNOWN_BUGS #13) opens its tab even on the first visit.
let appSessionStarted = false;

const tabIndex = key => TABS.findIndex(t => t.key === key);
const HOME     = tabIndex('home');
const WORKOUTS = tabIndex('workouts');   // shown and highlighted under the routine detail

const honoursRequest = (request, sessionStarted) =>
  Boolean(request) && (sessionStarted || request.skipAppStart);

function initialRoute() {
  const pending = peekPendingTabRequest();
  const request = honoursRequest(pending, appSessionStarted) ? pending : null;
  const i = request ? tabIndex(request.key) : -1;
  return i === -1
    ? { index: HOME, state: null, requestId: null }
    : { index: i, state: request.state, requestId: request.id };
}

// ── Detail pane (App.module.css .detailPane) ──────────────────
// Slides in from the right over 380 ms cubic-bezier(0.4, 0, 0.2, 1) and back out the same
// way; the page stays mounted for 320 ms after a close, as the web's detailMounted timer
// (so it is dropped just before the slide ends, as on the web). Mounted open (after a
// remount, e.g. back from Profile) it shows at once with no slide, like the web's pane that
// renders with its open class.
const PANE_MS = 380;
const PANE_UNMOUNT_MS = 320;

function DetailPane({ detail, onBack }) {
  const { width } = useWindowDimensions();
  const [lingering, setLingering] = useState(detail);
  const x = useSharedValue(detail ? 0 : width);

  useEffect(() => {
    if (detail) {
      setLingering(detail);
      x.value = withTiming(0, { duration: PANE_MS, easing: easings.slide });
      return undefined;
    }
    x.value = withTiming(width, { duration: PANE_MS, easing: easings.slide });
    const t = setTimeout(() => setLingering(null), PANE_UNMOUNT_MS);
    return () => clearTimeout(t);
  }, [detail, width, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shown = detail ?? lingering;

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.pane, style]}
      pointerEvents={detail ? 'auto' : 'none'}
      accessibilityElementsHidden={!detail}
      importantForAccessibility={detail ? 'auto' : 'no-hide-descendants'}
    >
      {shown ? <WorkoutDetailScreen key={`${shown.id}-${shown.seq}`} id={shown.id} onBack={onBack} /> : null}
    </Animated.View>
  );
}

export default function AppShell() {
  const focused = useIsFocused();

  const [initial] = useState(initialRoute);

  const [activeIndex, setActiveIndex] = useState(initial.index);
  // The web's location.state for the visible tab: set by a tab request, cleared by any other
  // tab change (a tap, a swipe or back navigates to a new location without state).
  const [locationState, setLocationState] = useState(initial.state);
  const [exitOpen, setExitOpen]       = useState(false);
  const swipeEnabled = useSharedValue(true);
  // The pages, the top bar and the tab bar, for a blurred backdrop drawn in the overlay host
  const blurTarget = useRef(null);

  // ── Routine detail pane ─────────────────────────────────
  // While it is open the Workouts tab is the one shown and highlighted (the web's activeIndex
  // is Workouts on /workouts/:id); a close returns to activeIndex, the tab it was opened from.
  const [detail, setDetail] = useState(getRoutineDetail);
  const [barsHidden, setBarsHidden] = useState(false);   // the exercise picker (body.picker-open)
  useLayoutEffect(() => {
    const sync = () => setDetail(getRoutineDetail());
    const unsubscribe = subscribeRoutineDetail(sync);
    sync();
    return unsubscribe;
  }, []);
  useEffect(() => { if (!detail) setBarsHidden(false); }, [detail]);

  // A tab change (tap, logo, back to Home) also leaves the detail, as any tab route does.
  const selectTab = useCallback(i => {
    setActiveIndex(i);
    setLocationState(null);
    closeRoutineDetail();
  }, []);

  // ── Outside-layout screens (Profile, active workout) ───────
  // While one is open the content below is unmounted, as the web unmounts AppLayout; on
  // return it mounts fresh on the same tab (the early return below drops the whole tree).
  // The tab state lives here, above it, like the web's URL. See src/lib/tabLayout.js.
  // Subscribed in a layout effect and read once right away, so a screen that announced
  // itself in the same commit is not missed.
  const [outside, setOutside] = useState(isOutsideTabLayoutOpen);
  const outsideRef = useRef(outside);
  useLayoutEffect(() => {
    const sync = () => {
      const open = isOutsideTabLayoutOpen();
      if (open === outsideRef.current) return;
      outsideRef.current = open;
      setOutside(open);
      if (open) {
        setExitOpen(false);
        swipeEnabled.value = true;   // a page that turned the swipe off is gone with it
        setBarsHidden(false);        // so is the picker
      }
    };
    const unsubscribe = subscribeOutsideTabLayout(sync);
    sync();
    return unsubscribe;
  }, [swipeEnabled]);

  // A tab request selects its tab every time, even the one already shown. Subscribing in a
  // layout effect leaves no gap after the first render in which a request could be parked for
  // the next mount instead.
  useLayoutEffect(() => {
    const apply = request => {
      const i = tabIndex(request.key);
      if (i === -1) return;
      setActiveIndex(i);
      setLocationState(request.state);
    };
    const sessionStarted = appSessionStarted;
    appSessionStarted = true;
    const parked = takePendingTabRequest();
    // A request that arrived after the first render (not the one it opened on) still applies,
    // unless this is the first visit, where AppStart opens Home (bar skipAppStart).
    if (honoursRequest(parked, sessionStarted) && parked.id !== initial.requestId) apply(parked);
    return subscribeTabRequests(apply);
  }, [initial]);

  // ── Android back (only while this screen is in front) ──────
  // Exit dialog open -> close it. Another tab -> Home. Home -> ask before leaving.
  const stateRef = useRef({ activeIndex, exitOpen, detail });
  stateRef.current = { activeIndex, exitOpen, detail };

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const { activeIndex: current, exitOpen: dialogOpen, detail: detailOpen } = stateRef.current;
      if (dialogOpen)        setExitOpen(false);
      else if (detailOpen)   closeRoutineDetail();   // navigate(-1): back to the tab it came from
      else if (current !== HOME) selectTab(HOME);
      else                   setExitOpen(true);
      return true;
    });
    return () => subscription.remove();
  }, [selectTab]));

  const tabs = useMemo(() => ({
    activeIndex,
    activeTab: TABS[activeIndex].key,
    locationState,
    goToTab: key => {
      const i = TABS.findIndex(t => t.key === key);
      if (i !== -1) selectTab(i);
    },
    setSwipeEnabled: enabled => { swipeEnabled.value = enabled; },
    setBarsHidden,
    blurTarget,
  }), [activeIndex, locationState, selectTab, swipeEnabled]);

  const shownIndex = detail ? WORKOUTS : activeIndex;

  if (outside) return <View style={styles.screen} />;

  return (
    <TabsContext.Provider value={tabs}>
      <View style={styles.screen}>
        <BlurTargetView ref={blurTarget} collapsable={false} style={styles.screen}>
          <TabPager
            pages={PAGES}
            activeIndex={shownIndex}
            focused={focused && !detail}
            swipeEnabled={swipeEnabled}
            onIndexChange={selectTab}
          />
          <DetailPane detail={detail} onBack={() => selectTab(WORKOUTS)} />
          {!barsHidden ? <TopBar onLogoPress={() => selectTab(HOME)} /> : null}
          {!barsHidden ? <TabBar tabs={TABS} activeIndex={shownIndex} onTabPress={selectTab} /> : null}
        </BlurTargetView>

        {/* Page layers above both bars (src/components/TabOverlay.js) */}
        <TabOverlayHost activeKey={detail ? 'routine-detail' : TABS[activeIndex].key} />

        {exitOpen && (
          <ExitDialog
            onStay={() => setExitOpen(false)}
            onLeave={exitApp}
          />
        )}
      </View>
    </TabsContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  pane: {
    backgroundColor: colors.bg,
  },
});
