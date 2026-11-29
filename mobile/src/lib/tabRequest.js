// mobile/src/lib/tabRequest.js
// ─────────────────────────────────────────────────────────────
// Asks the tab screen (src/screens/AppShell.js) to show a tab. Stands in for the web's
// navigate('/workouts', { state }) to a tab route (client/src/App.jsx):
//  - Every request is delivered, even the same tab twice in a row, so a second
//    "Continue -> History" after the user moved to another tab still switches.
//  - `state` is the web's location.state (for example { newPlan: true }); the tab screen
//    exposes it to the pages until the user changes tab.
//  - A request made while the tab screen is not mounted (onboarding, sign in) waits for its
//    next mount, which then applies the web's AppStart rule (see AppShell.js), unless it is
//    sent with { skipAppStart: true } (the end of onboarding, KNOWN_BUGS #13).
// Works from any screen, and from a timer whose screen has already unmounted, as the web's
// navigate does.
// ─────────────────────────────────────────────────────────────

const listeners = new Set();
let pending = null;
let nextId  = 1;

export function requestTab(key, state = null, { skipAppStart = false } = {}) {
  const request = { id: nextId++, key, state, skipAppStart };
  if (listeners.size > 0) {
    pending = null;
    listeners.forEach(listener => listener(request));
  } else {
    pending = request;
  }
}

// The tab screen subscribes while mounted. Returns the unsubscribe function.
export function subscribeTabRequests(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The request left for the tab screen's next mount, if any, without clearing it (for a pure
// render).
export function peekPendingTabRequest() {
  return pending;
}

// The same request, cleared (once the tab screen has mounted).
export function takePendingTabRequest() {
  const request = pending;
  pending = null;
  return request;
}

// Development builds only: on-device checks send requests from the JS debugger.
if (__DEV__) globalThis.__atlasRequestTab = requestTab;
