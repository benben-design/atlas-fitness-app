// mobile/app/onboarding.js
// ─────────────────────────────────────────────────────────────
// The onboarding route with the web's OnboardingRoute guard (client/src/App.jsx): a user who
// has completed onboarding is sent to My Workouts. That also happens the moment the
// onboarding finishes (markOnboardingComplete), exactly as on the web. The tab screen then
// applies the AppStart rule: the first visit in this JS run opens Home instead.
// Android back minimizes the app, as on the web.
// ─────────────────────────────────────────────────────────────
import { useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../src/hooks/useAuth';
import { useMinimizeOnBack } from '../src/hooks/useMinimizeOnBack';
import { requestTab } from '../src/lib/tabRequest';
import OnboardingScreen from '../src/screens/OnboardingScreen';

export default function OnboardingRoute() {
  const { user } = useAuth();
  useMinimizeOnBack();

  if (user?.onboarding_completed) return <ToMyWorkouts />;
  return <OnboardingScreen />;
}

// <Navigate to="/workouts" replace />. The request goes out first: a tab screen already in
// the stack (a deep link opened over it) receives it at once; otherwise the tab screen finds
// it when it mounts. dismissTo returns to that existing tab screen, or replaces this route
// when there is none, so there is never a second tab screen.
function ToMyWorkouts() {
  const router = useRouter();
  useFocusEffect(useCallback(() => {
    requestTab('workouts');
    router.dismissTo('/');
  }, [router]));
  return null;
}
