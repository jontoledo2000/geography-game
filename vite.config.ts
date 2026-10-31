/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // The only chunk above 500 kB is the Europe dataset (~1.4 MB, ~0.5 MB gzip), loaded lazily on
    // purpose (see App.tsx). The app code chunk is ~235 kB: review this limit if code grows.
    chunkSizeWarningLimit: 1500,
  },
  test: {
    // Core and pipeline tests are pure TS: no DOM environment needed.
    environment: 'node',
    include: ['src/**/*.test.ts', 'data-pipeline/**/*.test.ts'],
  },
});
