// mobile/app/workout-active.js
// TEMPORARY: replaced by the active workout port in Phase 3. Back already minimizes, as on
// the web.
import { useMinimizeOnBack } from '../src/hooks/useMinimizeOnBack';
import { placeholderScreen } from '../src/screens/Placeholder';

const Placeholder = placeholderScreen('Active Workout');

export default function ActiveWorkoutScreen() {
  useMinimizeOnBack();
  return <Placeholder />;
}
