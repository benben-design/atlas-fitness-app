// mobile/app/_layout.js
// ─────────────────────────────────────────────────────────────
// Root layout: providers, the loading screen while the session and storage load, and the
// screen stack with the web's route guards (client/src/App.jsx):
//   signed out                -> signin
//   signed in, not onboarded  -> onboarding
//   onboarded                 -> the tab screen and the screens pushed over it
// When a guard changes, Expo Router moves to the first screen the user may see, in the
// order declared below, which is where the web's <Navigate> redirects lead. Onboarding stays
// reachable once onboarded: app/onboarding.js redirects from there itself, as the web's
// OnboardingRoute does (to My Workouts, through the AppStart rule in AppShell.js).
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync } from 'expo-keep-awake';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import ErrorBoundary from '../src/components/ErrorBoundary';
import GrainOverlay from '../src/components/GrainOverlay';
import LoadingScreen from '../src/components/LoadingScreen';
import { AuthProvider, useAuth } from '../src/hooks/useAuth';
import { loadStorage } from '../src/lib/storage';
import { colors } from '../src/theme';

// The native splash stays until the first frame is painted, then fades out over 200ms, as
// the Capacitor build did (launchAutoHide false, SplashScreen.hide() on mount).
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 200, fade: true });

// The web has no route transitions. The routine detail is a pane in the tab screen (it slides
// in there); app/workouts/[id].js is only its deep link.
const SCREEN_OPTIONS = {
  headerShown: false,
  animation: 'none',
  contentStyle: { backgroundColor: colors.bg },
};

export default function RootLayout() {
  // Development builds only: keep the screen on while the app is open, so on-device tests
  // are not cut off by the phone's screen timeout. Never active in release builds.
  useEffect(() => {
    if (__DEV__) activateKeepAwakeAsync('atlas-dev').catch(() => {});
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <KeyboardProvider>
        <StatusBar style="light" />
        <ErrorBoundary>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ErrorBoundary>
        <GrainOverlay />
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    loadStorage().finally(() => setStorageReady(true));
  }, []);

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  if (loading || !storageReady) return <LoadingScreen />;

  const signedIn  = Boolean(user);
  const onboarded = Boolean(user?.onboarding_completed);

  return (
    <Stack screenOptions={SCREEN_OPTIONS}>
      <Stack.Protected guard={signedIn && onboarded}>
        <Stack.Screen name="index" />
        <Stack.Screen name="workouts/[id]" />
        <Stack.Screen name="workout-active" />
        <Stack.Screen name="profile" />
        {__DEV__ && <Stack.Screen name="dev-sheet" />}
        {__DEV__ && <Stack.Screen name="dev-reorder" />}
      </Stack.Protected>

      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="signin" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
