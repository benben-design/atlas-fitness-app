// mobile/app/onboarding.js
// ─────────────────────────────────────────────────────────────
// The onboarding route with the web's OnboardingRoute guard (client/src/App.jsx): a user who
// has completed onboarding is sent to My Workouts, and the tab screen then applies the
// AppStart rule: the first visit in this JS run opens Home instead. The end of onboarding
// (markOnboardingComplete) passes through here too, after its own tab request.
// Android back minimizes the app, as on the web.
// ─────────────────────────────────────────────────────────────
import { useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../src/hooks/useAuth';
import { useMinimizeOnBack } from '../src/hooks/useMinimizeOnBack';
import { peekPendingTabRequest, requestTab } from '../src/lib/tabRequest';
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
// when there is none, so there is never a second tab screen. When the onboarding has just
// finished, its own request (My Workouts with the banner, or Home) is already waiting for the
// tab screen and is kept (fixed in RN only, KNOWN_BUGS #13).
function ToMyWorkouts() {
  const router = useRouter();
  useFocusEffect(useCallback(() => {
    if (!peekPendingTabRequest()) requestTab('workouts');
    router.dismissTo('/');
  }, [router]));
  return null;
}
