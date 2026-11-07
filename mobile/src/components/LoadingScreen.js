// mobile/src/components/LoadingScreen.js
// ─────────────────────────────────────────────────────────────
// Shown while the session is restored (client/src/App.jsx LoadingScreen): the circle logo with
// a pulsing lime glow, "ATLAS" with a glow, and a shimmering bar.
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors, em, fonts, textReset } from '../theme';

const LOGO = require('../../assets/images/circle-logo.png');

// The web's two text shadows (40px and 80px blur), rendered by Chrome to a transparent image
// (scripts/make-glow.mjs): Android clips large text shadows to the glyph bounds. The image is
// the text box plus GLOW_PAD on each side.
const BRAND_GLOW = require('../../assets/images/loading-brand-glow.png');
const GLOW_PAD = 100;
const GLOW_WIDTH = 370;
const GLOW_HEIGHT = 252;

const EASE_IN_OUT = Easing.bezier(0.42, 0, 0.58, 1);

export default function LoadingScreen() {
  // atlas-pulse: 2.4s ease-in-out infinite, glow 14px / 0.3 -> 28px / 0.6 -> back
  // atlas-shimmer: 1.2s ease-in-out infinite, opacity 0.3 -> 1 -> 0.3
  const pulse   = useSharedValue(0);
  const shimmer = useSharedValue(0);

  useEffect(() => {
    pulse.value   = withRepeat(withTiming(1, { duration: 1200, easing: EASE_IN_OUT }), -1, true);
    shimmer.value = withRepeat(withTiming(1, { duration: 600,  easing: EASE_IN_OUT }), -1, true);
  }, [pulse, shimmer]);

  const strongGlow = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const bar        = useAnimatedStyle(() => ({ opacity: 0.3 + 0.7 * shimmer.value }));

  return (
    <View style={styles.wrapper}>
      <View style={styles.logoBox}>
        <View style={[styles.glow, styles.glowSoft]} />
        <Animated.View style={[styles.glow, styles.glowStrong, strongGlow]} />
        <Image source={LOGO} style={styles.logo} />
      </View>

      <View style={styles.brandBox}>
        <Image source={BRAND_GLOW} style={styles.brandGlow} />
        <Text style={styles.brand}>ATLAS</Text>
      </View>

      <Animated.View style={[styles.bar, bar]} />
    </View>
  );
}

const LOGO_SIZE = 88;
const BRAND_SIZE = 52;

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  logoBox:    { width: LOGO_SIZE, height: LOGO_SIZE },
  logo:       { width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: LOGO_SIZE / 2 },
  glow:       { ...StyleSheet.absoluteFill, borderRadius: LOGO_SIZE / 2 },
  glowSoft:   { boxShadow: '0 0 14px rgba(232, 255, 71, 0.3)' },
  glowStrong: { boxShadow: '0 0 28px rgba(232, 255, 71, 0.6)' },
  brand: {
    ...textReset,
    fontFamily: fonts.brand,
    fontWeight: '900',
    fontSize: BRAND_SIZE,
    lineHeight: BRAND_SIZE,
    letterSpacing: em(0.18, BRAND_SIZE),
    // CSS adds the letter spacing after the last letter too, which shifts the centered word
    // left by half of it; Android does not.
    paddingRight: em(0.18, BRAND_SIZE),
    color: colors.accent,
  },
  // The glow is centered on the text by the box's alignItems (an absolute child with no
  // left/right is aligned like a static one); percentages resolve against the screen here.
  brandBox: {
    alignItems: 'center',
  },
  brandGlow: {
    position: 'absolute',
    top: -GLOW_PAD,
    width: GLOW_WIDTH,
    height: GLOW_HEIGHT,
  },
  bar: {
    width: 48,
    height: 2,
    marginTop: 4,
    backgroundColor: colors.accent,
  },
});
