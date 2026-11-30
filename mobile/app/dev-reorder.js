// mobile/app/dev-reorder.js
// ─────────────────────────────────────────────────────────────
// DEVELOPMENT ONLY route for the reorder list test bench (risk R5) (src/dev/ReorderBench.js),
// `atlas-dev://dev-reorder`. In a release build __DEV__ is the constant false, so Metro drops
// the require below and the bench never enters the bundle; the route only redirects home.
// It is declared in app/_layout.js only under __DEV__.
// ─────────────────────────────────────────────────────────────
import { Redirect } from 'expo-router';

const DevReorder = __DEV__
  ? require('../src/dev/ReorderBench').default
  : () => <Redirect href="/" />;

export default DevReorder;
