// mobile/src/components/GrainOverlay.js
// ─────────────────────────────────────────────────────────────
// The film-grain layer from global.css (body::after): a 256 px noise tile repeated over the
// whole screen at 2.8% opacity, above the app's content, never catching touches. Native
// modals open in their own window above it.
// The tile is rendered by scripts/make-grain.mjs from the web's SVG filter.
// ─────────────────────────────────────────────────────────────
import { Image, StyleSheet, View } from 'react-native';

const GRAIN = require('../../assets/images/grain.png');

export default function GrainOverlay() {
  return (
    <View style={styles.overlay} pointerEvents="none">
      <Image source={GRAIN} resizeMode="repeat" style={styles.tile} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    opacity: 0.028,
  },
  tile: {
    flex: 1,
    width: '100%',
  },
});
