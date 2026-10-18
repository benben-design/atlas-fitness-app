// mobile/app/index.js
// Phase 1 spike home. Replaced by the real app shell in Phase 2.
import { StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';

const SPIKES = [
  { href: '/spike-3d?model=draco', label: '3D model - Draco GLB (as on the web)' },
  { href: '/spike-3d?model=plain', label: '3D model - decoded GLB (fallback)' },
  { href: '/spike-coach', label: 'Coach streaming (expo/fetch)' },
  { href: '/spike-auth', label: 'Auth - tokens in secure storage' },
];

export default function SpikeHome() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>ATLAS DEV</Text>
      <Text style={styles.subtitle}>Phase 1 spike - 3D model, coach streaming, auth</Text>
      <View style={styles.list}>
        {SPIKES.map(s => (
          <Link key={s.href} href={s.href} style={styles.link}>{s.label}</Link>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0a0a0f', padding: 24 },
  title:    { color: '#e8ff47', fontSize: 32, fontWeight: '700', letterSpacing: 4 },
  subtitle: { color: '#8888aa', fontSize: 14 },
  list:     { marginTop: 24, gap: 12, alignSelf: 'stretch' },
  link:     { color: '#f0f0f5', fontSize: 16, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#1c1c28', overflow: 'hidden' },
});
