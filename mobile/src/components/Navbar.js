// mobile/src/components/Navbar.js
// ─────────────────────────────────────────────────────────────
// The top bar and the bottom tab bar from client/src/components/Navbar.jsx, phone layout
// (the 705px media rules). Both float above the tab pager.
//   TopBar  - logo (-> Home), PRO badge when is_pro_effective, username + avatar (-> Profile),
//             red dot while no gender is set
//   TabBar  - five tabs with lucide icons and a sliding lime indicator
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import AvatarCharacter from './AvatarCharacter';
import { colors, easings, em, fonts, layout, textReset } from '../theme';

const LOGO = require('../../assets/images/circle-logo.png');

// ─────────────────────────────────────────────────────────────
// TopBar
// ─────────────────────────────────────────────────────────────

export function TopBar({ onLogoPress }) {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const username      = user?.username ?? user?.email?.split('@')[0] ?? '';
  const profileNeeded = !user?.gender;

  return (
    <View style={[styles.topBar, { height: layout.navbarHeight + insets.top, paddingTop: insets.top }]}>

      {/* Logo + PRO lockup */}
      <View style={styles.logoLockup}>
        <Pressable onPress={onLogoPress} accessibilityLabel="Atlas">
          <Image source={LOGO} style={styles.logo} />
        </Pressable>
        {/* Capability badge: true for complimentary grants too */}
        {user?.is_pro_effective && (
          <View style={styles.proBadge} pointerEvents="none">
            <Text style={styles.proBadgeText}>PRO</Text>
          </View>
        )}
      </View>

      {/* Avatar (navigates to Profile) */}
      <Pressable
        onPress={() => router.push('/profile')}
        style={({ pressed }) => [styles.avatarBtn, pressed && styles.avatarBtnPressed]}
        accessibilityLabel="Edit profile"
      >
        <Text style={styles.username} numberOfLines={1}>{username}</Text>
        <View style={styles.avatarRing}>
          <AvatarCharacter
            gender={user?.gender ?? null}
            color={user?.avatar_color ?? colors.accent}
            size={38}
            username={user?.username ?? ''}
          />
          {profileNeeded && <View style={styles.profileBadge} pointerEvents="none" />}
        </View>
      </Pressable>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// TabBar
// ─────────────────────────────────────────────────────────────

export function TabBar({ tabs, activeIndex, onTabPress }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // Sliding indicator: left = index * 20% + 3.5%, 380ms cubic-bezier(0.4, 0, 0.2, 1)
  const indicatorLeft = useSharedValue(width * (activeIndex * 0.2 + 0.035));
  useEffect(() => {
    indicatorLeft.value = withTiming(width * (activeIndex * 0.2 + 0.035), { duration: 380, easing: easings.slide });
  }, [activeIndex, width, indicatorLeft]);
  const indicatorStyle = useAnimatedStyle(() => ({ left: indicatorLeft.value }));

  return (
    <View style={[styles.tabBar, { height: layout.tabBarHeight + insets.bottom, paddingBottom: insets.bottom }]}>
      <Animated.View style={[styles.tabIndicator, { width: width * 0.13 }, indicatorStyle]} pointerEvents="none" />

      {tabs.map(({ key, label, Icon }, i) => {
        const active = i === activeIndex;
        const color  = active ? colors.accent : colors.textMuted;
        return (
          <Pressable
            key={key}
            onPress={() => onTabPress(i)}
            style={({ pressed }) => [styles.tabBtn, pressed && styles.tabBtnPressed]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
          >
            <Icon size={22} strokeWidth={1.8} color={color} />
            <Text style={[styles.tabLabel, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles (Navbar.module.css)
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(10, 10, 15, 0.98)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(232, 255, 71, 0.08)',
    boxShadow: '0 1px 0 rgba(232, 255, 71, 0.05), 0 8px 32px rgba(0, 0, 0, 0.4)',
  },

  // Logo + PRO
  logoLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  proBadge: {
    backgroundColor: 'rgba(232, 255, 71, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(232, 255, 71, 0.3)',
    borderRadius: 100,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  proBadgeText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 9.6,
    lineHeight: 9.6,
    letterSpacing: em(0.1, 9.6),
    color: colors.accent,
  },

  // Avatar button
  avatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
    borderRadius: 100,
  },
  avatarBtnPressed: {
    opacity: 0.85,
  },
  username: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 16,
    letterSpacing: em(0.08, 16),
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  avatarRing: {
    borderRadius: 19,
    boxShadow: '0 0 0 2px rgba(0, 0, 0, 0.3)',
  },
  profileBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.badgeRed,
    borderWidth: 2,
    borderColor: colors.bg,
    boxShadow: '0 0 6px rgba(255, 59, 48, 0.6)',
  },

  // Bottom tab bar
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    flexDirection: 'row',
    backgroundColor: 'rgba(10, 10, 15, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(232, 255, 71, 0.08)',
    boxShadow: '0 -1px 0 rgba(232, 255, 71, 0.04), 0 -8px 32px rgba(0, 0, 0, 0.5)',
  },
  tabIndicator: {
    position: 'absolute',
    top: 0,
    height: 2,
    backgroundColor: colors.accent,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    boxShadow: '0 0 10px rgba(232, 255, 71, 0.6)',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabBtnPressed: {
    opacity: 0.7,
  },
  tabLabel: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 9.6,
    lineHeight: 9.6,
    letterSpacing: em(0.1, 9.6),
    textTransform: 'uppercase',
  },
});
