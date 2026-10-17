// mobile/app/index.js
// Phase 1 spike home. Replaced by the real app shell in Phase 2.
import { StyleSheet, Text, View } from 'react-native';

export default function SpikeHome() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>ATLAS DEV</Text>
      <Text style={styles.subtitle}>Phase 1 spike - 3D model, coach streaming, auth</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0a0a0f' },
  title:    { color: '#e8ff47', fontSize: 32, fontWeight: '700', letterSpacing: 4 },
  subtitle: { color: '#8888aa', fontSize: 14 },
});
