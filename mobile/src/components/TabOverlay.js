// mobile/src/components/TabOverlay.js
// ─────────────────────────────────────────────────────────────
// Layers a tab page draws above the whole tab screen: over the top bar and the tab bar, fixed
// to the screen however far the page is scrolled. Fixed in RN only (KNOWN_BUGS #16): on the
// web, My Workouts' modal, confirm sheet, toast and menu backdrop are position: fixed inside
// the tab pane, whose `will-change: translate` makes the pane their containing block, so they
// sit under both bars and move with the scroll.
//
//   <TabOverlay tabKey="workouts">{...layers...}</TabOverlay>   in the page
//   <TabOverlayHost activeKey={...} />                          in AppShell, after the bars
//
// The page hands its layers to the host on every render (a tiny store, so only the host
// re-renders; the pages never re-render because of it). The host draws them in a full-screen
// box above the bars, so they still use the page's state and callbacks. A page's layers are
// hidden, not unmounted, while another tab is shown (Android back from an open sheet goes to
// Home as on the web, and the sheet is still open on return), and dropped when the page
// unmounts.
// ─────────────────────────────────────────────────────────────
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

// ── Store: tab key -> the layers that page wants drawn ──────
const layers    = new Map();
const listeners = new Set();
let version = 0;

function setLayers(key, node) {
  if (node == null) {
    if (!layers.has(key)) return;
    layers.delete(key);
  } else {
    layers.set(key, node);
  }
  version += 1;
  listeners.forEach(listener => listener());
}

const subscribe   = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const getSnapshot = () => version;

// ── Page side ───────────────────────────────────────────────
export function TabOverlay({ tabKey, children }) {
  // Every render: the host always draws the page's latest layers.
  useLayoutEffect(() => { setLayers(tabKey, children ?? null); });
  useLayoutEffect(() => () => setLayers(tabKey, null), [tabKey]);
  return null;
}

// ── Shell side ──────────────────────────────────────────────
export function TabOverlayHost({ activeKey }) {
  useSyncExternalStore(subscribe, getSnapshot);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {[...layers].map(([key, node]) => (
        <View
          key={key}
          style={[StyleSheet.absoluteFill, key !== activeKey && styles.hidden]}
          pointerEvents="box-none"
        >
          {node}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { display: 'none' },
});
