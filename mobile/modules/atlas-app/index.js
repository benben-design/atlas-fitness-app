// mobile/modules/atlas-app/index.js
// ─────────────────────────────────────────────────────────────
// Local native module (Android): the exit and minimize actions of @capacitor/app.
// ─────────────────────────────────────────────────────────────
import { requireNativeModule } from 'expo';

const AtlasApp = requireNativeModule('AtlasApp');

// Closes the app (LEAVE in the exit dialog). The next launch starts fresh.
export const exitApp = () => AtlasApp.exitApp();

// Sends the app to the background with its state kept (back on auth, onboarding and the
// active workout).
export const minimizeApp = () => AtlasApp.minimizeApp();
