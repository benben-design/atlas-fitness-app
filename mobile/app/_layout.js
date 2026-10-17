// mobile/app/_layout.js
// Root layout. Phase 1 spike shell: dark background, light status bar, no headers.
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0a0a0f' } }} />
    </>
  );
}
