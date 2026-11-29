// mobile/src/hooks/useTabs.js
// ─────────────────────────────────────────────────────────────
// What the tab pages can do with the tab screen around them: read the visible tab and the
// web's location.state for it (`locationState`, set by requestTab), switch tabs, and turn the
// swipe off while a full-screen layer is open (the web's data-no-swipe). `blurTarget` is the
// BlurTargetView around the pages and both bars, for a blurred backdrop in a <TabOverlay>.
// Provided by src/screens/AppShell.js.
// ─────────────────────────────────────────────────────────────
import { createContext, useContext } from 'react';

export const TabsContext = createContext(null);

export function useTabs() {
  const context = useContext(TabsContext);
  if (!context) throw new Error('useTabs must be used within the tab screen');
  return context;
}
