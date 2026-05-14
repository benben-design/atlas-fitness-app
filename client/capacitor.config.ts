import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.atlas.app',
  appName: 'Atlas',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
