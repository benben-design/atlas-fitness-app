// mobile/src/dev/ReorderBench.js
// ─────────────────────────────────────────────────────────────
// DEVELOPMENT ONLY. Risk R5 check for react-native-reorderable-list with Gesture Handler 3 and
// Reanimated 4 (Phase 3 step 04): single rows mixed with a block that moves as one item (a
// superset), started by a long press of 500 ms that fails past 8 px (the web's dnd-kit
// TouchSensor { delay: 500, tolerance: 8 }), with auto-scroll at the edges. A tap on a row
// must still work and a scroll must never start a drag. Opened with atlas-dev://dev-reorder.
// ─────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import ReorderableList, { reorderItems, useIsActive, useReorderableDrag } from 'react-native-reorderable-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';

const START = [
  ...Array.from({ length: 6 }, (_, i) => ({ key: `r${i + 1}`, label: `Row ${i + 1}` })),
  { key: 'ss', label: 'Superset', members: ['Member A', 'Member B', 'Member C'] },
  ...Array.from({ length: 8 }, (_, i) => ({ key: `r${i + 7}`, label: `Row ${i + 7}` })),
];

function Cell({ item, listPan, onTap }) {
  const drag = useReorderableDrag();
  const active = useIsActive();
  const longPress = useMemo(() => Gesture.LongPress()
    .minDuration(500)
    .maxDistance(8)
    .runOnJS(true)
    .simultaneousWithExternalGesture(listPan)
    .onStart(() => { console.log(`[bench] drag ${item.key}`); drag(); }),
  [drag, item.key, listPan]);

  return (
    <GestureDetector gesture={longPress}>
      <View style={[styles.cell, item.members && styles.block, active && styles.active]} collapsable={false}>
        <Pressable onPress={() => onTap(item.label)} style={styles.tapZone}>
          <Text style={styles.label}>{item.label}</Text>
        </Pressable>
        {item.members?.map(m => (
          <Pressable key={m} onPress={() => onTap(m)} style={styles.member}>
            <Text style={styles.memberText}>{m}</Text>
          </Pressable>
        ))}
      </View>
    </GestureDetector>
  );
}

export default function ReorderBench() {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(START);
  const [last, setLast] = useState('-');
  const listPan = useMemo(() => Gesture.Pan(), []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Text style={styles.status}>last: {last}</Text>
      <Text style={styles.status} numberOfLines={2}>{data.map(d => d.key).join(' ')}</Text>
      <ReorderableList
        data={data}
        keyExtractor={d => d.key}
        panGesture={listPan}
        autoscrollThreshold={0.2}
        animationDuration={250}
        shouldUpdateActiveItem
        cellAnimations={{ opacity: 1, transform: [] }}
        onReorder={({ from, to }) => {
          console.log(`[bench] reorder ${from} -> ${to}`);
          setLast(`reorder ${from} -> ${to}`);
          setData(d => reorderItems(d, from, to));
        }}
        renderItem={({ item }) => (
          <Cell item={item} listPan={listPan} onTap={l => { console.log(`[bench] tap ${l}`); setLast(`tap ${l}`); }} />
        )}
        contentContainerStyle={styles.content}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  status: { color: colors.text, fontFamily: fonts.body, fontSize: 13, paddingHorizontal: 16, paddingVertical: 4 },
  content: { padding: 16, gap: 8 },
  cell: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginBottom: 8,
  },
  block: { borderColor: colors.superset },
  active: { opacity: 0.4, boxShadow: '0 8px 32px rgba(0, 0, 0, 0.45)', borderColor: colors.accent },
  tapZone: { padding: 18 },
  label: { color: colors.text, fontFamily: fonts.display, fontSize: 17 },
  member: { paddingVertical: 14, paddingHorizontal: 30, borderTopWidth: 1, borderTopColor: colors.border },
  memberText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 14 },
});
