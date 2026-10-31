/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    // Core and pipeline tests are pure TS: no DOM environment needed.
    environment: 'node',
    include: ['src/**/*.test.ts', 'data-pipeline/**/*.test.ts'],
  },
});
