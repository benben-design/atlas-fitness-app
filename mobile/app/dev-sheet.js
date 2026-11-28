// mobile/app/dev-sheet.js
// ─────────────────────────────────────────────────────────────
// DEVELOPMENT ONLY: a test bench for the shared Sheet (src/components/Sheet.js), which no
// screen of step 03 uses yet. Open with `atlas-dev://dev-sheet`. Release builds redirect
// away, and the route is only declared in development (app/_layout.js).
// Checks: slow drag under 150 px snaps back, past 150 px closes, a fast short flick closes,
// backdrop tap, Android back, the opening tap does not close it, scrolling inside, keyboard.
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Sheet, { SheetDragZone } from '../src/components/Sheet';
import { colors, fonts, textReset } from '../src/theme';

export default function DevSheet() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState([]);
  const note = msg => setLog(l => [`${new Date().toISOString().slice(17, 23)} ${msg}`, ...l].slice(0, 8));

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <View style={[styles.page, { paddingTop: insets.top + 24 }]}>
      <Text style={styles.title}>Sheet test bench</Text>
      <Pressable style={styles.open} onPress={() => { setOpen(true); note('opened'); }}>
        <Text style={styles.openText}>Open sheet</Text>
      </Pressable>
      {log.map((l, i) => <Text key={i} style={styles.log}>{l}</Text>)}

      {open && (
        <Sheet
          onClose={() => { setOpen(false); note('onClose'); }}
          style={[styles.sheet, { paddingBottom: 32 + insets.bottom }]}
        >
          <SheetDragZone style={styles.header}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Drag me from here</Text>
          </SheetDragZone>
          <ScrollView style={styles.scroll}>
            {Array.from({ length: 30 }, (_, i) => (
              <Text key={i} style={styles.row}>Row {i + 1}: scroll inside the sheet</Text>
            ))}
          </ScrollView>
          <TextInput style={styles.input} placeholder="Keyboard test" placeholderTextColor={colors.textMuted} />
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page:      { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16, gap: 12 },
  title:     { ...textReset, fontFamily: fonts.display, fontSize: 30, color: colors.text },
  open:      { backgroundColor: colors.accent, borderRadius: 8, padding: 14, alignItems: 'center' },
  openText:  { ...textReset, fontFamily: fonts.display, fontSize: 18, color: colors.onAccent },
  log:       { ...textReset, fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  sheet:     { maxHeight: '88%', paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  header:    { paddingVertical: 8, alignItems: 'center', gap: 10 },
  handle:    { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border },
  sheetTitle:{ ...textReset, fontFamily: fonts.display, fontSize: 22, color: colors.text },
  scroll:    { flexGrow: 0 },
  row:       { ...textReset, fontFamily: fonts.body, fontSize: 14, color: colors.text, paddingVertical: 10 },
  input:     { height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 6, color: colors.text, paddingHorizontal: 12 },
});
