import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.benbarshai.atlas',
  appName: 'Atlas',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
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
