import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fitcore.app',
  appName: 'FitCore',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
