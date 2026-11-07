// mobile/src/screens/AppShell.js
// ─────────────────────────────────────────────────────────────
// The tab screen: AppLayout + Navbar from client/src/App.jsx. Five pages in a swipeable pager
// (all mounted, so each keeps its state), the top bar and bottom tab bar above them, Android
// back handling and the exit dialog. A fresh start always opens on Home; other screens can
// return here on a given tab with the `tab` param (router.dismissTo('/?tab=history')).
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useSharedValue } from 'react-native-reanimated';
import { BarChart2, Clock, Dumbbell, Home, MessageSquare } from 'lucide-react-native';
import ExitDialog from '../components/ExitDialog';
import { TabBar, TopBar } from '../components/Navbar';
import TabPager from '../components/TabPager';
import { TabsContext } from '../hooks/useTabs';
import { placeholderTab } from './Placeholder';
import { exitApp } from '../../modules/atlas-app';
import { colors } from '../theme';

// Order matches the bottom bar
const TABS = [
  { key: 'workouts', label: 'Workouts', Icon: Dumbbell,      Page: placeholderTab('My Workouts') },
  { key: 'home',     label: 'Home',     Icon: Home,          Page: placeholderTab('Home') },
  { key: 'history',  label: 'History',  Icon: Clock,         Page: placeholderTab('History') },
  { key: 'progress', label: 'Progress', Icon: BarChart2,     Page: placeholderTab('Progress') },
  { key: 'coach',    label: 'Coach',    Icon: MessageSquare, Page: placeholderTab('Coach') },
];
const PAGES = TABS.map(t => t.Page);
const HOME = 1;

export default function AppShell() {
  const { tab } = useLocalSearchParams();
  const focused = useIsFocused();

  const [activeIndex, setActiveIndex] = useState(HOME);
  const [exitOpen, setExitOpen]       = useState(false);
  const swipeEnabled = useSharedValue(true);

  // Arriving with ?tab=<key> selects that tab.
  useEffect(() => {
    const i = TABS.findIndex(t => t.key === tab);
    if (i !== -1) setActiveIndex(i);
  }, [tab]);

  // ── Android back (only while this screen is in front) ──────
  // Exit dialog open -> close it. Another tab -> Home. Home -> ask before leaving.
  const stateRef = useRef({ activeIndex, exitOpen });
  stateRef.current = { activeIndex, exitOpen };

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const { activeIndex: current, exitOpen: dialogOpen } = stateRef.current;
      if (dialogOpen)        setExitOpen(false);
      else if (current !== HOME) setActiveIndex(HOME);
      else                   setExitOpen(true);
      return true;
    });
    return () => subscription.remove();
  }, []));

  const tabs = useMemo(() => ({
    activeIndex,
    activeTab: TABS[activeIndex].key,
    goToTab: key => {
      const i = TABS.findIndex(t => t.key === key);
      if (i !== -1) setActiveIndex(i);
    },
    setSwipeEnabled: enabled => { swipeEnabled.value = enabled; },
  }), [activeIndex, swipeEnabled]);

  return (
    <TabsContext.Provider value={tabs}>
      <View style={styles.screen}>
        <TabPager
          pages={PAGES}
          activeIndex={activeIndex}
          focused={focused}
          swipeEnabled={swipeEnabled}
          onIndexChange={setActiveIndex}
        />
        <TopBar onLogoPress={() => setActiveIndex(HOME)} />
        <TabBar tabs={TABS} activeIndex={activeIndex} onTabPress={setActiveIndex} />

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
});
