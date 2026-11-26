// mobile/src/lib/tabLayout.js
// ─────────────────────────────────────────────────────────────
// Which screens the web renders outside the tab layout (client/src/App.jsx: /profile and
// /workout/active are their own routes, outside AppLayout). While one of them is open the web
// has unmounted the whole tab layout (Navbar and all five pages), and on return everything
// mounts fresh: pages reload, the coach starts a fresh chat, the 3D model loads again.
// In the app those screens are pushed over the tab screen, which stays mounted, so they
// announce themselves here (through hooks/useOutsideTabLayout.js) and the tab screen
// (screens/AppShell.js) unmounts its content while any is open and remounts it on return,
// keeping the selected tab.
// Screens that the web renders inside AppLayout (the routine detail) must not use it.
// ─────────────────────────────────────────────────────────────

const listeners = new Set();
let openCount = 0;

function emit() {
  listeners.forEach(listener => listener());
}

// Called when such a screen mounts. Returns the function to call when it unmounts.
export function enterOutsideTabLayout() {
  openCount++;
  emit();
  let left = false;
  return () => {
    if (left) return;
    left = true;
    openCount--;
    emit();
  };
}

export function isOutsideTabLayoutOpen() {
  return openCount > 0;
}

export function subscribeOutsideTabLayout(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
