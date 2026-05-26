# Capacitor

Capacitor wraps the Vite-built React web app in a native iOS/Android shell, giving it access to native device APIs (share sheet, camera, etc.) while keeping a single shared codebase.

## Current State

| Thing | Status |
|---|---|
| Packages installed | ✅ — `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android` |
| Config file | ✅ — `client/capacitor.config.ts` |
| Plugins installed | ✅ — `@capacitor/share`, `@capacitor/camera` |
| `ios/` native project | ❌ — not yet added (`npx cap add ios`) |
| `android/` native project | ❌ — not yet added (`npx cap add android`) |

## Config — `client/capacitor.config.ts`

```ts
{
  appId:   'com.atlas.app',   // Bundle ID — used in App Store / Play Store
  appName: 'Atlas',
  webDir:  'dist',            // Vite build output that Capacitor packages
  server: {
    androidScheme: 'https',   // Required for Android WebView cookie security
  },
}
```

`webDir: 'dist'` means you must run `npm run build` inside `client/` before syncing to native.

## Installed Plugins

| Package | Used in | What it does |
|---|---|---|
| `@capacitor/share` | `client/src/lib/shareWorkout.js` | Opens the native OS share sheet with a PNG file |
| `@capacitor/camera` | `client/src/components/WorkoutShareSheet.jsx` | Opens the native photo picker / camera for the photo share card |

## How Native vs Web is Detected

`Capacitor.isNativePlatform()` returns `true` only inside the iOS/Android app, `false` in a browser. Use this to branch native vs web behaviour:

```js
import { Capacitor } from '@capacitor/core';

if (Capacitor.isNativePlatform()) {
  // native path — use Capacitor plugins
} else {
  // web path — use Web APIs (Web Share API, file input, etc.)
}
```

This pattern is already used in `shareWorkout.js` and `WorkoutShareSheet.jsx`.

## Share Flow (already implemented)

`client/src/lib/shareWorkout.js` → `shareWorkout(node)`:
1. **Native app** (`isNativePlatform() === true`) — converts PNG Blob to base64, calls `Share.share({ files: [base64] })` → OS share sheet
2. **Mobile browser** — `navigator.canShare({ files })` → Web Share API → OS share sheet
3. **Desktop browser** — downloads the PNG

## Camera / Photo Picker Flow (already implemented)

`WorkoutShareSheet.jsx` photo mode:
1. **Native app** — `Camera.pickImages()` → native photo library picker
2. **Web** — `<input type="file" accept="image/*">` → browser file picker

## Workflow: Adding Native Platforms (when ready)

```bash
# From client/
npm run build                  # build the web app first
npx cap add ios                # creates client/ios/ Xcode project
npx cap add android            # creates client/android/ Android Studio project
```

## Workflow: Syncing Web Changes to Native

Every time you change React code, rebuild and sync:

```bash
# From client/
npm run build
npx cap sync                   # copies dist/ into ios/ and android/, updates plugins
```

`cap sync` = `cap copy` (copy web assets) + `cap update` (update native plugin code).

## Workflow: Running on Device / Simulator

```bash
npx cap open ios               # opens Xcode — build + run from there
npx cap open android           # opens Android Studio — build + run from there
```

For live reload during development (web changes reflect instantly without a full rebuild):

```bash
# In client/capacitor.config.ts, temporarily add:
server: { url: 'http://YOUR_LOCAL_IP:5173', cleartext: true }
# Then run npm run dev, and cap open ios/android
# IMPORTANT: remove server.url before production build
```

## Key Notes

- The `ios/` and `android/` folders are gitignored — they are generated artifacts, not source code
- All business logic stays in the React/JS layer; native plugins are only called at the boundary
- `@capacitor/ios` and `@capacitor/android` are `devDependencies` — they provide the native project templates and CLI tooling, not runtime JS code
- `@capacitor/core` and plugin packages (`share`, `camera`) are `dependencies` — they ship in the JS bundle
- Capacitor 8 requires iOS 14+ and Android API 23+ (Android 6.0)
- For App Store submission you need a paid Apple Developer account ($99/yr); for Play Store a one-time $25 fee