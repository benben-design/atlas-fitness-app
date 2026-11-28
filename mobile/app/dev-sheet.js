// mobile/app/dev-sheet.js
// ─────────────────────────────────────────────────────────────
// DEVELOPMENT ONLY route for the Sheet test bench (src/dev/SheetBench.js),
// `atlas-dev://dev-sheet`. In a release build __DEV__ is the constant false, so Metro drops
// the require below and the bench never enters the bundle; the route only redirects home.
// It is declared in app/_layout.js only under __DEV__.
// ─────────────────────────────────────────────────────────────
import { Redirect } from 'expo-router';

const DevSheet = __DEV__
  ? require('../src/dev/SheetBench').default
  : () => <Redirect href="/" />;

export default DevSheet;
