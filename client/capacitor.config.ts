import { CapacitorConfig } from '@capacitor/cli';

// Live-reload (dev only): set CAP_SERVER_URL to your laptop's LAN URL, e.g.
//   $env:CAP_SERVER_URL="http://192.168.1.42:5173"; npx cap sync android
// When the env var is UNSET (every normal/production build) no server.url is
// added, so the app loads the bundled dist/ — live-reload can never leak into a
// shipped build.
const liveReloadUrl = process.env.CAP_SERVER_URL;

const config: CapacitorConfig = {
  appId: 'com.benbarshai.atlas',
  appName: 'Atlas',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    ...(liveReloadUrl ? { url: liveReloadUrl, cleartext: true } : {}),
  },
  plugins: {
    SplashScreen: {
      // Keep the native splash up until the web app has painted, then hide it
      // from JS (App.jsx) — avoids the white flash between splash and first paint.
      launchAutoHide: false,
      backgroundColor: '#0a0d16',   // matches the splash artwork background
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
};

export default config;
