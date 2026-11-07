// mobile/app/onboarding.js
// TEMPORARY: replaced by the onboarding port in Phase 3. Back already minimizes, as on the web.
import { useMinimizeOnBack } from '../src/hooks/useMinimizeOnBack';
import { placeholderScreen } from '../src/screens/Placeholder';

const Placeholder = placeholderScreen('Onboarding');

export default function OnboardingScreen() {
  useMinimizeOnBack();
  return <Placeholder />;
}
