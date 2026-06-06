// client/vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    // ── Cacheable React vendor chunk ────────────────────────────
    // Keep only React in a stable, long-cached chunk. Everything else
    // (incl. the heavy Three.js stack) is left to Rollup so that deps
    // imported ONLY by lazy components become async chunks — loaded on
    // demand, NOT preloaded on the initial / auth screen.
    rollupOptions: {
      output: {
        // Keep React in its own long-cached chunk. Critically, do NOT manually
        // chunk anything else: a catch-all 'vendor' chunk drags the 3D stack
        // (Three.js) back into an eagerly-preloaded chunk. Leaving the rest to
        // Rollup lets Three.js stay inside the async MuscleModel chunk, so it's
        // loaded on demand and never on the initial / auth screen.
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('node_modules/react') || id.includes('scheduler')) return 'react-vendor';
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    // Proxy API calls to Express so you never deal with CORS in development
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
