// mobile/src/components/ExerciseDetailSheet.js
// ─────────────────────────────────────────────────────────────
// The shared exercise detail bottom sheet, ported from
// client/src/components/ExerciseDetailSheet.jsx + its CSS module. Accepts a full exercise or
// a partial routine item: when `description` is missing (routine items carry no description,
// difficulty or subgroup), it loads the muscle's exercises on mount and shows the matching
// one, or the item itself if the load fails or finds nothing.
//  - portaled above everything on the web: a Sheet (Modal) here
//  - overlay rgba(0, 0, 0, 0.6) with blur(4px), fading in over 200 ms
//  - slides up over 320 ms cubic-bezier(0.16, 1, 0.3, 1); drag from the handle and header
//    (useDragDismiss, threshold 150); at most 88% of the screen height
//  - hugs its content: the web's min-height 54vh is dropped on purpose (Ben, 2026-11-30;
//    MIGRATION_PROGRESS.md, Decisions), and the loading area has a fixed height close to
//    typical content (badges + three description lines) so the sheet does not jump on load
// Used by the routine detail and the exercise picker (step 04) and the Home panel (step 10).
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Sheet, { SheetDragZone } from './Sheet';
import Spinner from './Spinner';
import { fetchExercisesByMuscle } from '../api/exercises';
import { colors, em, fonts, lh, textReset } from '../theme';

const DIFFICULTY_COLOR = {
  beginner:     { bg: colors.beginnerTint,     color: colors.beginner },
  intermediate: { bg: colors.intermediateTint, color: colors.intermediate },
  advanced:     { bg: colors.advancedTint,     color: colors.advanced },
};

export default function ExerciseDetailSheet({ exercise, onClose, blurTarget }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const exerciseId = exercise.exercise_id ?? exercise.id;
  const isPartial  = exercise.description === undefined;

  const [full,    setFull]    = useState(isPartial ? null : exercise);
  const [loading, setLoading] = useState(isPartial);

  useEffect(() => {
    if (!isPartial) return;
    let alive = true;
    fetchExercisesByMuscle(exercise.muscle_group)
      .then(list => { if (alive) setFull(list.find(e => e.id === exerciseId) ?? exercise); })
      .catch(() => { if (alive) setFull(exercise); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ex   = full ?? exercise;
  const diff = DIFFICULTY_COLOR[ex.difficulty] ?? null;
  const muscle = `${ex.muscle_group}${ex.muscle_subgroup ? ` · ${ex.muscle_subgroup}` : ''}`;

  return (
    <Sheet
      onClose={onClose}
      enterDuration={320}
      backdropFadeDuration={200}
      blurTarget={blurTarget}
      style={[styles.sheet, { maxHeight: height * 0.88 }]}
    >
      {/* ── Drag zone: handle + header ── */}
      <SheetDragZone style={styles.dragZone}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.muscle}>{muscle.toUpperCase()}</Text>
            <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{ex.exercise_name}</Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={styles.closeText}>{'✕'}</Text>
          </Pressable>
        </View>
      </SheetDragZone>

      {/* ── Body ── */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={[styles.body, { paddingBottom: 32 + insets.bottom }]}
      >
        {loading ? (
          <View style={styles.loadingWrap}><Spinner /></View>
        ) : (
          <>
            <View style={styles.badges}>
              {ex.difficulty && diff ? (
                <View style={[styles.badge, { backgroundColor: diff.bg }]}>
                  <Text style={[styles.badgeText, { color: diff.color }]}>{ex.difficulty.toUpperCase()}</Text>
                </View>
              ) : null}
              {ex.equipment ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{ex.equipment.toUpperCase()}</Text>
                </View>
              ) : null}
            </View>
            {ex.description ? <Text style={styles.desc}>{ex.description}</Text> : null}
          </>
        )}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    boxShadow: colors.sheetShadow,
  },
  dragZone: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  // .muscle: 10px, 700 (DM Sans 600), 0.12em, uppercase, muted, line-height 1.6
  muscle: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 10,
    lineHeight: lh(10),
    letterSpacing: em(0.12, 10),
    color: colors.textMuted,
  },
  // <h2 class="title">: Bebas 22, 0.06em, heading bold, line-height 1.1
  title: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 22,
    lineHeight: 24.2,
    letterSpacing: em(0.06, 22),
    color: colors.text,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    ...textReset,
    fontSize: 12,
    color: colors.textMuted,
  },
  bodyScroll: {
    flexGrow: 1,
    flexShrink: 1,
  },
  body: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 12,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 100,
    backgroundColor: colors.whiteHairline,
  },
  badgeText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    lineHeight: lh(11),
    letterSpacing: em(0.08, 11),
    color: colors.textMuted,
  },
  desc: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: lh(14),
    color: colors.textMuted,
  },
  // Fixed height ~ typical content: a badge row (17.6 + 8) + the 12 gap + three 22.4 lines of
  // description, so the sheet barely moves when the loaded content replaces the spinner
  loadingWrap: {
    height: 105,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
