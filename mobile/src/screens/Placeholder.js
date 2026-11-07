// mobile/src/screens/Placeholder.js
// ─────────────────────────────────────────────────────────────
// TEMPORARY stand-ins for the pages ported in Phase 3. Each is deleted when its real page
// lands. Tab pages scroll past the screen height, so the swipe can be checked against
// vertical scrolling.
// ─────────────────────────────────────────────────────────────
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsTabActive } from '../components/TabPager';
import { colors, fonts, layout, textReset } from '../theme';

export function placeholderTab(title) {
  function PlaceholderTab() {
    const insets = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const active = useIsTabActive();
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={{
          minHeight: height * 1.5,
          paddingTop: layout.navbarHeight + insets.top + 24,
          paddingBottom: layout.tabBarHeight + insets.bottom + 24,
          alignItems: 'center',
        }}
      >
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.note}>Ported in Phase 3{active ? '' : ' (inactive)'}</Text>
      </ScrollView>
    );
  }
  return PlaceholderTab;
}

export function placeholderScreen(title, children = null) {
  function PlaceholderScreen() {
    const insets = useSafeAreaInsets();
    return (
      <View style={[styles.page, styles.center, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.note}>Ported in Phase 3</Text>
        {children}
      </View>
    );
  }
  return PlaceholderScreen;
}

const styles = StyleSheet.create({
  page:   { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  title:  { ...textReset, fontFamily: fonts.display, fontSize: 40, color: colors.text },
  note:   { ...textReset, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
});
