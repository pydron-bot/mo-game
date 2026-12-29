import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  // One three.js for the game and the engine, or materials of one are strangers to the other.
  resolve: { dedupe: ['three', '@dimforge/rapier3d-deterministic-compat'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  test: { include: ['tests/**/*.test.ts'] },
});
