# Capacitor

Capacitor wraps the Vite-built React web app in a native iOS/Android shell, giving it access to native device APIs (share sheet, camera, etc.) while keeping a single shared codebase.

## Current State

| Thing | Status |
|---|---|
| Packages installed | ✅ — `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android` |
| Config file | ✅ — `client/capacitor.config.ts` |
| Plugins installed | ✅ — `@capacitor/share`, `@capacitor/camera`, `@capacitor/splash-screen`, `@capacitor/status-bar` |
| `android/` native project | ✅ — added at `client/android/` (tracked in git, see Key Notes) |
| `ios/` native project | ❌ — not yet added (`npx cap add ios`); needs a Mac, out of scope for now |
| Production API URL for native builds | ✅ — `client/.env.production` → `https://fitness-app-f1xe.vercel.app` (see "Production Build for Native") |
| Android media permissions | ✅ — `READ_MEDIA_IMAGES` + `READ_EXTERNAL_STORAGE` (maxSdk 32) in `AndroidManifest.xml` |
| On-device cookie-auth verification | ⏳ — pending; follow [android-device-test.md](android-device-test.md) |

## Config — `client/capacitor.config.ts`

```ts
{
  appId:   'com.benbarshai.atlas', // Bundle ID — locked, used in App Store / Play Store
  appName: 'Atlas',
  webDir:  'dist',                 // Vite build output that Capacitor packages
  server: {
    androidScheme: 'https',        // WebView origin = https://localhost (secure cookies)
  },
  plugins: {
    SplashScreen: { /* launchAutoHide:false, hidden from JS on app mount */ },
  },
}
```

`webDir: 'dist'` means you must run `npm run build` inside `client/` before syncing to native.

## Production Build for Native

The native app cannot reach `localhost` — it must talk to the deployed server. The API URL
is selected by build mode, not by editing code:

- `npm run dev` → development mode → app routes `/api` through the **Vite proxy** to
  `localhost:3001`. `VITE_API_URL` is effectively ignored (see `client/src/lib/api.js`).
- `npm run build` → production mode → Vite loads **`client/.env.production`**, which sets
  `VITE_API_URL=https://fitness-app-f1xe.vercel.app`. That URL is baked into the JS bundle
  Capacitor packages, so every native build ships pointed at production — never localhost.

So the only file that controls the native app's backend is `client/.env.production`. Editing it
never affects the localhost dev flow. Full follow-along: [android-device-test.md](android-device-test.md).

## Live Reload (dev only)

Avoid the `build → cap sync → Run ▶` loop during UI iteration by pointing the Android shell at
your laptop's Vite dev server over the LAN.

**Golden rule: live-reload is env-gated. The `CAP_SERVER_URL` env var must be UNSET for any
real build or cap sync. When unset, `capacitor.config.ts` adds no `server.url` — the bundled
`dist/` is used as normal.**

### How to use

1. Find your laptop's LAN IP (e.g. `ipconfig` → IPv4 address, e.g. `192.168.1.42`).
2. Start the Vite dev server bound to all interfaces:
   ```
   # from client/
   npm run dev:host
   ```
   Vite prints the LAN URL, e.g. `http://192.168.1.42:5173`.
3. In a second terminal, sync with the URL set (PowerShell):
   ```powershell
   $env:CAP_SERVER_URL="http://192.168.1.42:5173"; npx cap sync android
   ```
4. Run from Android Studio ▶ — the app loads from your dev server. UI changes in React hot-reload instantly on device with no rebuild.
5. **Before any production build or shipping**: close the dev server, unset the env var, run `npm run build && npx cap sync android` normally. The `capacitor.config.ts` guard ensures no `server.url` leaks into the build.

Note: the dev server talks to `localhost:3001` via Vite proxy — the phone and laptop must be on the same Wi-Fi network.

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

`WorkoutShareSheet.jsx` photo mode (`pickPhoto()`):
1. **Native app** — `Camera.requestPermissions({ permissions: ['photos'] })` then
   `Camera.getPhoto({ source: CameraSource.Photos })` → native photo **library** picker.
   We only pick from the gallery — we never capture from the camera, so **no `CAMERA`
   permission** is declared.
2. **Web** — `<input type="file" accept="image/*">` → browser file picker

### Android media permissions (in `AndroidManifest.xml`)

```xml
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />          <!-- API 33+ -->
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE"
    android:maxSdkVersion="32" />                                                <!-- API <= 32 -->
```

These map to the Capacitor `'photos'` permission. The `@capacitor/camera` plugin itself
declares **no** `<uses-permission>` (only `<queries>` for intent visibility), so the app must
declare these. Don't add `CAMERA` or `WRITE_EXTERNAL_STORAGE` — we use neither.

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

## Cookie Auth in the WebView

Auth depends on `SameSite=None; Secure` httpOnly cookies, which native WebViews can block.
**`CapacitorHttp` is intentionally left OFF** — enabling it routes `fetch` through the native
cookie jar (fixes auth) but **buffers responses, breaking the AI coach's SSE streaming**
(`res.body.getReader()` in `CoachPage.jsx`). Do not enable it blindly. The on-device test
checklist and the exact reversible fallback (Plan A / Plan B, with the coach endpoint
protected) live in [android-device-test.md](android-device-test.md). Decide during device
testing, not before. Roadmap: [store-launch.md](store-launch.md).

## Key Notes

- `client/android/` **is tracked in git** (it contains hand-edited source like
  `AndroidManifest.xml`). Do not delete/regenerate `android/` casually — you'd lose the
  manifest permission edits. Generated bits are ignored via `client/android/.gitignore`:
  the synced web bundle (`app/src/main/assets/public/`) and Gradle build outputs. The Vite
  build dir `client/dist/` is also gitignored (root `.gitignore`). `client/ios/` is **not**
  added yet and is **not** currently in `.gitignore` — add an ignore entry when iOS is set up.
- All business logic stays in the React/JS layer; native plugins are only called at the boundary
- `@capacitor/ios` and `@capacitor/android` are `devDependencies` — they provide the native project templates and CLI tooling, not runtime JS code
- `@capacitor/core` and plugin packages (`share`, `camera`) are `dependencies` — they ship in the JS bundle
- Capacitor 8 requires iOS 14+ and Android API 23+ (Android 6.0)
- For App Store submission you need a paid Apple Developer account ($99/yr); for Play Store a one-time $25 fee