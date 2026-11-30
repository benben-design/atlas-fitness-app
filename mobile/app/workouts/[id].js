// mobile/app/workouts/[id].js
// ─────────────────────────────────────────────────────────────
// Deep link to a routine (atlas-dev://workouts/<id>). The routine detail itself is a pane in
// the tab screen (src/screens/WorkoutDetailScreen.js, opened through src/lib/routineDetail.js),
// as the web renders /workouts/:id inside AppLayout. This route only opens that pane and
// returns to the tab screen.
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { openRoutineDetail } from '../../src/lib/routineDetail';
import { colors } from '../../src/theme';

export default function RoutineLink() {
  const { id } = useLocalSearchParams();
  useEffect(() => {
    if (id) openRoutineDetail(id);
    router.dismissTo('/');
  }, [id]);
  return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
}
