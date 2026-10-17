// mobile/app/_layout.js
// Root layout. Phase 1 spike shell: dark background, light status bar, no headers.
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync } from 'expo-keep-awake';

export default function RootLayout() {
  // Development builds only: keep the screen on while the app is open, so on-device tests
  // are not cut off by the phone's 30 s screen timeout. Never active in release builds.
  useEffect(() => {
    if (__DEV__) activateKeepAwakeAsync('atlas-dev').catch(() => {});
  }, []);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0a0a0f' } }} />
    </>
  );
}
