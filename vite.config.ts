import { defineConfig } from 'vitest/config';
import { offlineApp } from 'fresnel-engine/vite';

export default defineConfig({
  base: './',
  plugins: [
    offlineApp({
      id: 'mo-game',
      version: '0.3.1',
      manifest: './public/manifest.webmanifest',
    }),
  ],
  // One three.js for the game and the engine, or materials of one are strangers to the other.
  resolve: { dedupe: ['three', '@dimforge/rapier3d-deterministic-compat'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['./tests/helpers/giftBaseSetup.ts'],
  },
});
